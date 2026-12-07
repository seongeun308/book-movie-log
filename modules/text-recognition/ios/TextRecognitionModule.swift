import ExpoModulesCore
import UIKit
import Vision

/// 13 문장 발췌 — 기기 안 글자 인식 (Vision VNRecognizeTextRequest, 한국어 iOS 16+).
/// 사진은 기기 밖으로 나가지 않음. 결과는 src/domain/ocr.ts OcrResult 모양:
/// { width, height, lines: [{ text, box: { x, y, w, h } }] } — 상자는 0~1, 사진 왼쪽 위 기준(방향 보정 후).
public class TextRecognitionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextRecognition")

    /// 앱이 고른 언어(ko-KR 등)를 이 기기 Vision 이 아는지
    Function("supportedLanguages") { () -> [String] in
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      return (try? request.supportedRecognitionLanguages()) ?? []
    }

    // AsyncFunction 은 기본으로 메인 스레드가 아닌 큐에서 돎 — 인식은 동기로 해도 화면이 멈추지 않음
    AsyncFunction("recognizeText") { (uri: String, languages: [String]) throws -> [String: Any] in
      let image = try Self.loadImage(uri)
      guard let cgImage = image.cgImage else { throw ImageLoadException(uri) }

      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = true
      request.recognitionLanguages = languages.isEmpty ? ["ko-KR", "en-US"] : languages

      let handler = VNImageRequestHandler(
        cgImage: cgImage,
        orientation: Self.orientation(image.imageOrientation),
        options: [:]
      )
      do {
        try handler.perform([request])
      } catch {
        throw RecognitionFailedException(error.localizedDescription)
      }

      let lines: [[String: Any]] = (request.results ?? []).compactMap { observation in
        guard let top = observation.topCandidates(1).first else { return nil }
        let b = observation.boundingBox // 0~1, 왼쪽 아래 기준
        return [
          "text": top.string,
          "box": ["x": b.minX, "y": 1 - b.maxY, "w": b.width, "h": b.height],
        ]
      }
      // UIImage.size 는 방향을 반영한 크기
      return [
        "width": image.size.width * image.scale,
        "height": image.size.height * image.scale,
        "lines": lines,
      ]
    }
  }

  private static func loadImage(_ uri: String) throws -> UIImage {
    let path: String
    if uri.hasPrefix("/") {
      path = uri
    } else if let url = URL(string: uri), url.isFileURL {
      path = url.path
    } else {
      throw ImageLoadException(uri)
    }
    guard let image = UIImage(contentsOfFile: path) else { throw ImageLoadException(uri) }
    return image
  }

  private static func orientation(_ o: UIImage.Orientation) -> CGImagePropertyOrientation {
    switch o {
    case .up: return .up
    case .upMirrored: return .upMirrored
    case .down: return .down
    case .downMirrored: return .downMirrored
    case .left: return .left
    case .leftMirrored: return .leftMirrored
    case .right: return .right
    case .rightMirrored: return .rightMirrored
    @unknown default: return .up
    }
  }
}

internal final class ImageLoadException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "사진을 열지 못했어요: \(param)"
  }
}

internal final class RecognitionFailedException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "글자를 인식하지 못했어요: \(param)"
  }
}
