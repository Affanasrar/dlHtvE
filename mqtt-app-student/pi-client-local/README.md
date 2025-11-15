## Local MQTT Subscriber (No GPIO)

This folder provides a minimal MQTT subscriber for testing your AWS IoT Core topics from a laptop/desktop without Raspberry Pi or GPIO.

- Subscribes to `<prefix>/+/<cmdSuffix>`
- Logs received messages
- Optionally echoes status `{"on": true|false}` to `<prefix>/<deviceId>/<statusSuffix>` (set `ECHO_STATUS=true|false`)

### Install
```bash
cd pi-client-local
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Configure with .env (recommended)
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```
The script automatically loads `.env` via `python-dotenv`.

### Environment Variables
Required:
- `AWS_IOT_ENDPOINT`
- `AWS_IOT_CA_PATH`
- `AWS_IOT_CERT_PATH`
- `AWS_IOT_KEY_PATH`

Optional:
- `AWS_IOT_PORT`            # default 8883
- `AWS_IOT_TOPIC_PREFIX`    # default shu/cs/lab3/devices
- `AWS_IOT_CMD_SUFFIX`      # default cmd
- `AWS_IOT_STATUS_SUFFIX`   # default status
- `ECHO_STATUS`             # default true

### Run
```bash
source .venv/bin/activate
# If you created .env, no exports needed
python local_test_subscriber.py
```

You should see:
```
[TEST] Connecting to <endpoint>:8883 as local-test-subscriber-...
[TEST] Connected (rc=0)
[TEST] Subscribed to: shu/cs/lab3/devices/+/cmd
```


