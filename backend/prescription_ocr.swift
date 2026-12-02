import Foundation
import Vision

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
if #available(macOS 13, *) {
    request.automaticallyDetectsLanguage = true
}
let image = URL(fileURLWithPath: CommandLine.arguments[1])
let handler = VNImageRequestHandler(url: image)
try handler.perform([request])
let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
try FileHandle.standardOutput.write(contentsOf: JSONEncoder().encode(lines))
