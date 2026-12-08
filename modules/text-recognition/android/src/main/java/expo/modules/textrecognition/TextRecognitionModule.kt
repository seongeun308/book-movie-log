package expo.modules.textrecognition

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.InputStream

/**
 * 13 문장 발췌 — 기기 안 글자 인식 (ML Kit Text Recognition v2, 한국어 모델 bundled).
 * iOS(Vision)와 같은 인터페이스 · 같은 결과 모양(src/domain/ocr.ts OcrResult):
 * { width, height, lines: [{ text, box: { x, y, w, h } }] } — 상자는 0~1, 사진 왼쪽 위 기준(방향 보정 후).
 * 사진은 기기 밖으로 나가지 않음.
 */
class TextRecognitionModule : Module() {
  private var recognizer: TextRecognizer? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun client(): TextRecognizer =
    recognizer ?: TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
      .also { recognizer = it }

  override fun definition() = ModuleDefinition {
    Name("TextRecognition")

    // 한국어 모델은 한글과 라틴 글자를 함께 읽음 (언어 지정 없음)
    Function("supportedLanguages") { listOf("ko-KR", "en-US") }

    AsyncFunction("recognizeText") { uri: String, _: List<String>, promise: Promise ->
      val bitmap = try {
        loadUprightBitmap(uri)
      } catch (e: Throwable) {
        null
      }
      if (bitmap == null) {
        promise.reject(ImageLoadException(uri))
      } else {
        val width = bitmap.width.toDouble()
        val height = bitmap.height.toDouble()
        client().process(InputImage.fromBitmap(bitmap, 0))
          .addOnSuccessListener { text ->
            val lines = text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
              val b = line.boundingBox ?: return@mapNotNull null
              mapOf(
                "text" to line.text,
                "box" to mapOf(
                  "x" to b.left / width,
                  "y" to b.top / height,
                  "w" to b.width() / width,
                  "h" to b.height() / height
                )
              )
            }
            promise.resolve(mapOf("width" to width, "height" to height, "lines" to lines))
          }
          .addOnFailureListener { e ->
            promise.reject(RecognitionFailedException(e.message ?: e.toString()))
          }
      }
    }

    OnDestroy {
      recognizer?.close()
      recognizer = null
    }
  }

  private fun open(uri: String): InputStream {
    if (uri.startsWith("/")) return File(uri).inputStream()
    val parsed = Uri.parse(uri)
    return when (parsed.scheme) {
      "file" -> File(parsed.path ?: throw ImageLoadException(uri)).inputStream()
      "content" -> context.contentResolver.openInputStream(parsed) ?: throw ImageLoadException(uri)
      else -> throw ImageLoadException(uri)
    }
  }

  /**
   * 사진을 읽어 EXIF 방향대로 세움. 긴 변이 MAX_SIDE 를 넘으면 2의 거듭제곱으로 줄여 읽음
   * (12MP 카메라 사진도 메모리 걱정 없이, 글자 크기는 인식에 충분하게).
   */
  private fun loadUprightBitmap(uri: String): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open(uri).use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw ImageLoadException(uri)

    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_SIDE) sample *= 2
    val decoded = open(uri).use {
      BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
    } ?: throw ImageLoadException(uri)

    val orientation = try {
      open(uri).use {
        ExifInterface(it).getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_NORMAL
        )
      }
    } catch (e: Throwable) {
      ExifInterface.ORIENTATION_NORMAL
    }
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.preScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.preScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> {
        matrix.postRotate(90f)
        matrix.preScale(-1f, 1f)
      }
      ExifInterface.ORIENTATION_TRANSVERSE -> {
        matrix.postRotate(270f)
        matrix.preScale(-1f, 1f)
      }
      else -> return decoded
    }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
    if (rotated != decoded) decoded.recycle()
    return rotated
  }

  private companion object {
    const val MAX_SIDE = 3000
  }
}

internal class ImageLoadException(uri: String) :
  CodedException("ERR_IMAGE_LOAD", "사진을 읽지 못했어요: $uri", null)

internal class RecognitionFailedException(reason: String) :
  CodedException("ERR_TEXT_RECOGNITION", "글자 인식에 실패했어요: $reason", null)
