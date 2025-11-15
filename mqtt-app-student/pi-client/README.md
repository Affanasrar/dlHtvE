## Raspberry Pi MQTT Subscriber (4-Channel Relay)

This Python client runs on a Raspberry Pi to control a 4-channel relay board as four devices used by the Next.js UI:

- lamp1 → Relay CH1
- fan1 → Relay CH2
- ac1 → Relay CH3
- plug1 → Relay CH4

It connects to AWS IoT Core using mutual TLS, subscribes to command topics, toggles relays, and publishes status updates.

### Topics (must match your web app)
- Command: `<prefix>/<deviceId>/<cmdSuffix>` with JSON payload `{"on": true|false}`
- Status: `<prefix>/<deviceId>/<statusSuffix>` with JSON payload `{"on": true|false}`

Defaults (configurable with env vars):
- `prefix`: `shu/cs/lab3/devices`
- `cmdSuffix`: `cmd`
- `statusSuffix`: `status`

### Prerequisites
- Raspberry Pi with 4-channel relay board wired to BCM GPIO pins
- AWS IoT Core thing, certificate, and policy attached
- Certificates/certs available on the Pi
- Python 3.9+ recommended

### Install
```bash
cd pi-client
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Note: On macOS or Windows, `RPi.GPIO` is not needed. For non-GPIO local testing, use the `pi-client-local` folder instead.

### Environment Variables
Provide these via your shell or a `.env` loaded before running:

Required:
- `AWS_IOT_ENDPOINT`           # e.g. a1b2c3d4e5f6-ats.iot.<region>.amazonaws.com
- `AWS_IOT_CA_PATH`            # default: pi-client/certs/AmazonRootCA1.pem
- `AWS_IOT_CERT_PATH`          # default: pi-client/certs/device-certificate.pem.crt
- `AWS_IOT_KEY_PATH`           # default: pi-client/certs/private.pem.key

Optional:
- `AWS_IOT_PORT`               # default: 8883
- `AWS_IOT_CLIENT_ID`          # default: raspi-relay-<timestamp>
- `AWS_IOT_TOPIC_PREFIX`       # default: shu/cs/lab3/devices
- `AWS_IOT_CMD_SUFFIX`         # default: cmd
- `AWS_IOT_STATUS_SUFFIX`      # default: status
- `RELAY_ACTIVE_LOW`           # default: true (most relay boards are active-low)
- `LAMP1_PIN`                  # default: 17 (BCM)
- `FAN1_PIN`                   # default: 27 (BCM)
- `AC1_PIN`                    # default: 22 (BCM)
- `PLUG1_PIN`                  # default: 23 (BCM)

### Wiring (default BCM pins)
- CH1 → BCM 17
- CH2 → BCM 27
- CH3 → BCM 22
- CH4 → BCM 23

Adjust pins via env vars if needed.

### Run (on Raspberry Pi)
```bash
source .venv/bin/activate
export AWS_IOT_ENDPOINT="your-endpoint-ats.iot.<region>.amazonaws.com"
# If your certs are in pi-client/certs with default names, you can omit these:
# export AWS_IOT_CA_PATH="certs/AmazonRootCA1.pem"
# export AWS_IOT_CERT_PATH="certs/device-certificate.pem.crt"
# export AWS_IOT_KEY_PATH="certs/private.pem.key"
python app.py
```

For laptop/desktop local testing without GPIO, see `pi-client-local/README.md`.

You should see logs like:
```
[MQTT] Connecting to <endpoint>:8883 as raspi-relay-...
[MQTT] Connected with result code 0
[MQTT] Subscribed to: shu/cs/lab3/devices/+/cmd
```

### Notes
- The code supports payloads like `{"on": true}` or `{"state": "ON"}` and also raw text `ON`/`OFF`.
- Status is published to `<prefix>/<deviceId>/status` with `{"on": true|false}` so the UI can reflect changes.
- On shutdown (Ctrl+C), the script disconnects and cleans up GPIO.

### Troubleshooting
- Ensure your AWS IoT policy allows connect, subscribe, publish to the topics used.
- Confirm certificates are valid and file paths are correct.
- If your relay board is active-high, set `RELAY_ACTIVE_LOW=false`.


