# Native guest acceptance checks

These opt-in Maestro flows exercise the connected Expo app and create a clearly labelled temporary guest profile. They use no account password and never clear app storage. Run them on a dedicated, signed-out test simulator. The first flow requires the welcome tour and account-choice screen before it types any profile information.

Use the project's installed Expo SDK and Expo Go. Start a separate packager if another device is already using the normal development server:

```sh
npx expo start --lan --port 8082
```

The LAN listener also accepts the simulator's `127.0.0.1` connection. In the current Node/Expo environment, `--localhost` binds IPv6 while advertising an IPv4 bundle URL, so it cannot serve that URL reliably. Leave the existing server on port 8081 running.

Install Expo Go on the dedicated simulator, open `exp://127.0.0.1:8082`, and dismiss Expo Go's first-run developer tutorial. Turn off its floating **Tools button** if it overlaps the app's **Skip** button. Then run the first flow with that simulator's explicit ID and a unique fixture name:

```sh
maestro --udid "$PAWLINK_TEST_SIMULATOR" test \
  -e PROFILE_NAME="Native Verification unique-run-id" \
  --test-output-dir /private/tmp/pawlink-native-start \
  tests/native/guest-profile-start.yaml
```

It ends on **Your preferences**, after saving the About you and pet-interest steps. Terminate and relaunch only this simulator's Expo Go process, then reopen the same project:

```sh
xcrun simctl terminate "$PAWLINK_TEST_SIMULATOR" host.exp.Exponent
xcrun simctl launch "$PAWLINK_TEST_SIMULATOR" host.exp.Exponent
xcrun simctl openurl "$PAWLINK_TEST_SIMULATOR" exp://127.0.0.1:8082
maestro --udid "$PAWLINK_TEST_SIMULATOR" test \
  --test-output-dir /private/tmp/pawlink-native-resume \
  tests/native/guest-profile-resume.yaml
```

The second flow requires the saved preferences step, chooses senior/small preferences, skips optional home details, accepts privacy consent, and reaches Home. Confirm the uniquely named profile's UID remains the same, `completed_at` is set, and the choices persist in the hosted database. Do not use a broad anonymous-user deletion for cleanup; remove only the exact fixture UID after its remaining adoption/message tests are finished.

These commands were exercised on a separate iPhone 17/iOS 26.4 simulator with Maestro 2.8.0 and Expo Go SDK 57. The native checks also opened My Journey's volunteer section and the public shelter visiting/adoption sections. They do not yet prove permanent-account email verification, OAuth consent, or a two-device adoption/messaging journey.

## Project demo flow

`project-demo.yaml` turns on the sample workspace, selects Bayside Paws Haven, opens the staff workspace, resets the sample data, checks the seeded adopter journey, and turns the demo off again, confirming live data returns. It only changes on-device sample data and the demo preference:

```sh
maestro --udid "$PAWLINK_TEST_SIMULATOR" test --test-output-dir /private/tmp/pawlink-project-demo tests/native/project-demo.yaml
```
