import Foundation

@main
struct RepCounterTests {
  static func main() {
    let pivot = CGPoint(x: 0, y: 0)
    let right = CGPoint(x: 25, y: 0)
    let up = CGPoint(x: 0, y: 25)
    let left = CGPoint(x: -25, y: 0)
    precondition(RepCounter.jointAngle(right, pivot, up) == 90)
    precondition(RepCounter.jointAngle(right, pivot, left) == 180)
    precondition(RepCounter.jointAngle(pivot, pivot, up) == nil)

    for (movement, resting, raised): (CoachedMovement, Double, Double) in [
      (.knee, 90, 165), (.arm, 5, 82), (.stand, 94, 170),
    ] {
      var counter = RepCounter(movement: movement, rangeLimit: nil, hold: 0.5)
      precondition(!counter.update(angle: raised, at: 0))
      precondition(!counter.update(angle: raised, at: 1))
      precondition(!counter.update(angle: resting, at: 2))
      precondition(!counter.update(angle: raised, at: 3))
      precondition(!counter.update(angle: raised, at: 3.25))
      precondition(counter.update(angle: raised, at: 3.5))
      precondition(!counter.update(angle: raised, at: 4))
      precondition(counter.count == 1 && counter.bestAngle == raised)
      precondition(!counter.update(angle: resting, at: 5))
      precondition(!counter.update(angle: raised, at: 6))
      counter.resetTracking()
      precondition(!counter.update(angle: raised, at: 7))
      precondition(counter.count == 1)
    }

    var limited = RepCounter(movement: .arm, rangeLimit: 35, hold: 0)
    precondition(!limited.update(angle: 5, at: 0))
    precondition(!limited.update(angle: 35, at: 1))
    precondition(limited.update(angle: 35, at: 1.25))
    print("iOS rep counter checks passed")
  }
}
