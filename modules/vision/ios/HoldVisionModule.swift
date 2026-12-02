import AVFoundation
import ExpoModulesCore
import UIKit
import Vision

private struct Exercise: Record {
  @Field var catalogue: String = ""
  @Field var reps: Int?
  @Field var sets: Int?
  @Field var holdSeconds: Double?
  @Field var maxRangeDegrees: Double?
}

public final class HoldVisionModule: Module {
  // Start/stop, permission callbacks, and preview attachment share the main queue.
  private var pending: UUID?
  private var camera: ExerciseCamera?

  public func definition() -> ModuleDefinition {
    Name("HoldVision")
    Events("session")
    View(HoldVisionView.self) {}

    Function("supports") { (exercise: Exercise) -> Bool in
      CoachedMovement(rawValue: exercise.catalogue) != nil
        && (exercise.maxRangeDegrees ?? 180) >= 12
    }

    AsyncFunction("start") { (exercise: Exercise, promise: Promise) in
      self.start(exercise, promise: promise)
    }.runOnQueue(.main)

    AsyncFunction("stop") { self.stop() }.runOnQueue(.main)
    OnDestroy { [weak self] in
      let camera = self?.camera
      DispatchQueue.main.async { camera?.stop() }
    }
  }

  private func start(_ exercise: Exercise, promise: Promise) {
    guard camera == nil, pending == nil else {
      promise.reject("ERR_CAMERA_BUSY", "An exercise session is already running.")
      return
    }
    guard let movement = CoachedMovement(rawValue: exercise.catalogue),
          (exercise.maxRangeDegrees ?? 180) >= 12 else {
      promise.reject("ERR_EXERCISE", "This exercise is available in manual mode.")
      return
    }
    guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front) else {
      promise.reject("ERR_CAMERA_UNAVAILABLE", "Camera coaching requires an iPhone with a front camera.")
      return
    }

    let token = UUID()
    pending = token
    let begin: (Bool) -> Void = { [weak self] allowed in
      guard let self, self.pending == token else {
        promise.resolve(nil)
        return
      }
      self.pending = nil
      guard allowed else {
        promise.reject("ERR_CAMERA_PERMISSION", "Allow camera access in Settings to use camera coaching.")
        return
      }
      let counter = RepCounter(movement: movement, rangeLimit: exercise.maxRangeDegrees,
                               hold: exercise.holdSeconds ?? 0)
      let target = min(1000, min(1000, max(1, exercise.reps ?? 10)) * min(1000, max(1, exercise.sets ?? 1)))
      let camera = ExerciseCamera(counter: counter, target: target)
      self.camera = camera
      camera.start(device: device, emit: { [weak self, weak camera] event in
        guard let self, let camera, self.camera === camera else { return }
        self.sendEvent("session", event)
        if event["kind"] as? String == "complete" { self.stop() }
      }, ready: { [weak self, weak camera] error in
        guard let self, let camera, self.camera === camera else {
          promise.resolve(nil)
          return
        }
        if let error {
          self.stop()
          promise.reject("ERR_CAMERA_START", error.localizedDescription)
        } else {
          HoldVisionView.show(camera.session)
          self.sendEvent("session", ["kind": "tracking", "available": false])
          promise.resolve(nil)
        }
      })
    }
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized: begin(true)
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { allowed in
        DispatchQueue.main.async { begin(allowed) }
      }
    default: begin(false)
    }
  }

  private func stop() {
    pending = nil
    guard let camera else { return }
    self.camera = nil
    HoldVisionView.show(nil)
    camera.stop()
  }
}

final class HoldVisionView: ExpoView {
  private static weak var current: HoldVisionView?
  private static weak var session: AVCaptureSession?
  private let preview = AVCaptureVideoPreviewLayer()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .black
    preview.videoGravity = .resizeAspectFill
    layer.addSublayer(preview)
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil {
      Self.current = self
      attach(Self.session)
    } else if Self.current === self {
      Self.current = nil
      attach(nil)
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    preview.frame = bounds
  }

  static func show(_ session: AVCaptureSession?) {
    self.session = session
    current?.attach(session)
  }

  private func attach(_ session: AVCaptureSession?) {
    preview.session = session
    if let connection = preview.connection, connection.isVideoOrientationSupported {
      connection.videoOrientation = .portrait
    }
  }
}

private final class ExerciseCamera: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  let session = AVCaptureSession()
  // Capture setup and pose analysis use one serial queue.
  private let queue = DispatchQueue(label: "org.holdmystick.pose")
  private let output = AVCaptureVideoDataOutput()
  private let pose = VNDetectHumanBodyPoseRequest()
  private var counter: RepCounter
  private let target: Int
  private var emit: (([String: Any]) -> Void)?
  private var started: Double = 0
  private var lastFrame: Double = 0
  private var tracked = false
  private var losses = 0
  private var smoothed: Double?
  private var finished = false
  private var side: Int?

  init(counter: RepCounter, target: Int) {
    self.counter = counter
    self.target = target
  }

  func start(device: AVCaptureDevice, emit: @escaping ([String: Any]) -> Void,
             ready: @escaping (Error?) -> Void) {
    queue.async {
      self.emit = emit
      do {
        try self.configure(device)
        self.started = ProcessInfo.processInfo.systemUptime
        self.session.startRunning()
        guard self.session.isRunning else { throw CameraError.unavailable }
        DispatchQueue.main.async { ready(nil) }
      } catch {
        DispatchQueue.main.async { ready(error) }
      }
    }
  }

  private enum CameraError: LocalizedError {
    case unavailable
    var errorDescription: String? { "The exercise camera could not start." }
  }

  private func configure(_ device: AVCaptureDevice) throws {
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    if session.canSetSessionPreset(.vga640x480) { session.sessionPreset = .vga640x480 }
    let input = try AVCaptureDeviceInput(device: device)
    guard session.canAddInput(input), session.canAddOutput(output) else { throw CameraError.unavailable }
    session.addInput(input)
    session.addOutput(output)
    output.alwaysDiscardsLateVideoFrames = true
    output.setSampleBufferDelegate(self, queue: queue)
    if let connection = output.connection(with: .video), connection.isVideoOrientationSupported {
      connection.videoOrientation = .portrait
    }
  }

  func stop() {
    queue.async {
      self.finished = true
      self.emit = nil
      self.output.setSampleBufferDelegate(nil, queue: nil)
      self.session.stopRunning()
    }
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sample: CMSampleBuffer,
                     from connection: AVCaptureConnection) {
    let now = ProcessInfo.processInfo.systemUptime
    guard !finished, now - lastFrame >= 0.10 else { return }
    if lastFrame > 0, now - lastFrame > 0.6 { trackingLost() }
    lastFrame = now
    guard let image = CMSampleBufferGetImageBuffer(sample) else {
      trackingLost()
      return
    }
    let picker = VNImageRequestHandler(cvPixelBuffer: image, orientation: .up)
    do {
      try picker.perform([pose])
      guard let observation = pose.results?.first,
            let angle = angle(in: observation, image: image) else {
        trackingLost()
        return
      }
      if !tracked { publish(["kind": "tracking", "available": true]) }
      tracked = true
      let filtered = smoothed.map { ($0 + angle) / 2 } ?? angle
      smoothed = filtered
      let rep = counter.update(angle: filtered, at: now)
      publish(["kind": "metrics", "angle": filtered, "bestAngle": counter.bestAngle, "formStatus": ""])
      if rep {
        publish(["kind": "rep", "count": counter.count, "angle": filtered, "bestAngle": counter.bestAngle])
      }
      if counter.count >= target {
        finished = true
        publish(["kind": "complete", "reps": counter.count, "bestAngle": counter.bestAngle,
                 "durationSeconds": Int(now - started), "trackingLosses": losses])
      }
    } catch {
      trackingLost()
    }
  }

  private func trackingLost() {
    if tracked {
      losses = min(1000, losses + 1)
      publish(["kind": "tracking", "available": false])
    }
    tracked = false
    smoothed = nil
    counter.resetTracking()
  }

  private func publish(_ event: [String: Any]) {
    guard let emit else { return }
    DispatchQueue.main.async { emit(event) }
  }

  private func angle(in pose: VNHumanBodyPoseObservation, image: CVPixelBuffer) -> Double? {
    typealias Joint = VNHumanBodyPoseObservation.JointName
    let joints: [[Joint]]
    switch counter.movement {
    case .knee: joints = [[.leftHip, .leftKnee, .leftAnkle], [.rightHip, .rightKnee, .rightAnkle]]
    case .arm: joints = [[.leftHip, .leftShoulder, .leftWrist], [.rightHip, .rightShoulder, .rightWrist]]
    case .stand: joints = [[.leftShoulder, .leftHip, .leftKnee], [.rightShoulder, .rightHip, .rightKnee]]
    }
    let width = Double(CVPixelBufferGetWidth(image))
    let height = Double(CVPixelBufferGetHeight(image))
    let candidates = joints.enumerated().compactMap { index, names -> (Int, Float, Double)? in
      let points = names.compactMap { try? pose.recognizedPoint($0) }
      guard points.count == 3, let confidence = points.map(\.confidence).min(), confidence >= 0.5 else {
        return nil
      }
      let pixels = points.map { CGPoint(x: $0.x * width, y: $0.y * height) }
      guard let angle = RepCounter.jointAngle(pixels[0], pixels[1], pixels[2]) else { return nil }
      return (index, confidence, angle)
    }
    if let side, let sameSide = candidates.first(where: { $0.0 == side }) { return sameSide.2 }
    guard let best = candidates.max(by: { $0.1 < $1.1 }) else { return nil }
    if side != nil { trackingLost() }
    side = best.0
    return best.2
  }
}
