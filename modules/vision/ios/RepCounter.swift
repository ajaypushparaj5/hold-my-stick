import Foundation

enum CoachedMovement: String {
  case knee = "knee-extension"
  case arm = "arm-raise"
  case stand = "sit-to-stand"

  var restingAngle: Double { self == .arm ? 0 : 90 }
  var targetTravel: Double {
    switch self {
    case .knee: return 65
    case .arm: return 70
    case .stand: return 70
    }
  }
}

struct RepCounter {
  let movement: CoachedMovement
  let targetTravel: Double
  let hold: Double
  private(set) var count = 0
  private(set) var bestAngle = 0.0
  private var ready = false
  private var reachedAt: Double?

  init(movement: CoachedMovement, rangeLimit: Double?, hold: Double) {
    self.movement = movement
    targetTravel = min(movement.targetTravel, rangeLimit ?? movement.targetTravel)
    self.hold = max(0.15, hold)
  }

  mutating func resetTracking() {
    ready = false
    reachedAt = nil
  }

  mutating func update(angle: Double, at time: Double) -> Bool {
    bestAngle = max(bestAngle, angle)
    let travel = angle - movement.restingAngle
    if travel <= targetTravel * 0.45 {
      ready = true
    }
    guard ready, travel >= targetTravel else {
      reachedAt = nil
      return false
    }
    let start = reachedAt ?? time
    reachedAt = start
    guard time - start >= hold else { return false }
    resetTracking()
    count += 1
    return true
  }

  static func jointAngle(_ a: CGPoint, _ joint: CGPoint, _ c: CGPoint) -> Double? {
    let ab = CGPoint(x: a.x - joint.x, y: a.y - joint.y)
    let cb = CGPoint(x: c.x - joint.x, y: c.y - joint.y)
    let length = hypot(ab.x, ab.y) * hypot(cb.x, cb.y)
    guard length > 1 else { return nil }
    let cosine = Double((ab.x * cb.x + ab.y * cb.y) / length)
    return acos(min(1, max(-1, cosine))) * 180 / Double.pi
  }
}
