package expo.modules.textrecognition

import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * 13 문장 발췌 — 기기 안 글자 인식. iOS(Vision)와 같은 인터페이스.
 * Android 는 아직 ML Kit 를 붙이지 않음 → supportedLanguages 는 빈 목록, recognizeText 는 오류.
 * 앱은 supportedLanguages 가 비면 "직접 입력"으로 안내함.
 */
class TextRecognitionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TextRecognition")

    Function("supportedLanguages") { emptyList<String>() }

    AsyncFunction("recognizeText") { _: String, _: List<String>, promise: Promise ->
      promise.reject(UnsupportedException())
    }
  }
}

internal class UnsupportedException :
  CodedException("ERR_TEXT_RECOGNITION_UNSUPPORTED", "Android 글자 인식은 아직 준비 중이에요.", null)
