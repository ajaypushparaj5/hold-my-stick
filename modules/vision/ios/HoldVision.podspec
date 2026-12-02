Pod::Spec.new do |s|
  s.name = 'HoldVision'
  s.version = '1.0.0'
  s.summary = 'On-device pose tracking for Hold My Stick'
  s.homepage = 'https://github.com/ajaypushparaj5/hold-my-stick'
  s.author = 'Hold My Stick'
  s.source = { :git => 'https://github.com/ajaypushparaj5/hold-my-stick.git' }
  s.platform = :ios, '15.1'
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '*.swift'
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision', 'AVFoundation'
end
