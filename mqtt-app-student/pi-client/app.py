#!/usr/bin/env python3
import json
import os
import signal
import sys
import time
from typing import Dict

import paho.mqtt.client as mqtt

try:
	import RPi.GPIO as GPIO 
	IS_PI = True
except Exception:
	
	IS_PI = False
	class MockGPIO:
		BCM = 'BCM'
		OUT = 'OUT'
		LOW = 0
		HIGH = 1
		_pins: Dict[int, int] = {}
		def setmode(self, *_): pass
		def setwarnings(self, *_): pass
		def setup(self, pin, mode): self._pins[pin] = self.LOW
		def output(self, pin, value): self._pins[pin] = value
		def cleanup(self): self._pins.clear()
	GPIO = MockGPIO()

def getenv(name: str, default: str = "") -> str:
	val = os.getenv(name)
	return val if val is not None and val.strip() != "" else default

AWS_IOT_ENDPOINT = getenv("AWS_IOT_ENDPOINT")
AWS_IOT_PORT = int(getenv("AWS_IOT_PORT", "8883"))
AWS_IOT_CLIENT_ID = getenv("AWS_IOT_CLIENT_ID", f"raspi-relay-{int(time.time())}")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_CERTS_DIR = os.path.join(BASE_DIR, "certs")
AWS_IOT_CA_PATH = getenv("AWS_IOT_CA_PATH", os.path.join(DEFAULT_CERTS_DIR, "AmazonRootCA1.pem"))
AWS_IOT_CERT_PATH = getenv("AWS_IOT_CERT_PATH", os.path.join(DEFAULT_CERTS_DIR, "device-certificate.pem.crt"))
AWS_IOT_KEY_PATH = getenv("AWS_IOT_KEY_PATH", os.path.join(DEFAULT_CERTS_DIR, "private.pem.key"))

TOPIC_PREFIX = getenv("AWS_IOT_TOPIC_PREFIX", "shu/cs/lab3/devices")
CMD_SUFFIX = getenv("AWS_IOT_CMD_SUFFIX", "cmd")
STATUS_SUFFIX = getenv("AWS_IOT_STATUS_SUFFIX", "status")

DEVICE_PIN_MAP = {
	"lamp1": int(getenv("LAMP1_PIN", "17")),  # Relay CH1
	"fan1": int(getenv("FAN1_PIN", "27")),    # Relay CH2
	"ac1": int(getenv("AC1_PIN", "22")),      # Relay CH3
	"plug1": int(getenv("PLUG1_PIN", "23")),  # Relay CH4
}

RELAY_ACTIVE_LOW = getenv("RELAY_ACTIVE_LOW", "false").lower() in ("1", "true", "yes", "y")

STATE: Dict[str, bool] = {k: False for k in DEVICE_PIN_MAP.keys()}

def gpio_setup() -> None:
	GPIO.setwarnings(False)
	GPIO.setmode(GPIO.BCM)
	for device_id, pin in DEVICE_PIN_MAP.items():
		GPIO.setup(pin, GPIO.OUT)
		_apply_gpio(pin, STATE[device_id])

def _apply_gpio(pin: int, on: bool) -> None:
	if RELAY_ACTIVE_LOW:
		GPIO.output(pin, GPIO.LOW if on else GPIO.HIGH)
	else:
		GPIO.output(pin, GPIO.HIGH if on else GPIO.LOW)

def set_device_state(device_id: str, on: bool) -> None:
	if device_id not in DEVICE_PIN_MAP:
		return
	pin = DEVICE_PIN_MAP[device_id]
	STATE[device_id] = on
	_apply_gpio(pin, on)

def cmd_topic_filter() -> str:
	return f"{TOPIC_PREFIX}/+/{CMD_SUFFIX}"

def status_topic(device_id: str) -> str:
	return f"{TOPIC_PREFIX}/{device_id}/{STATUS_SUFFIX}"

def parse_on_from_payload(payload: bytes) -> bool:
	try:
		data = json.loads(payload.decode("utf-8"))
		if isinstance(data, dict):
			if isinstance(data.get("on"), bool):
				return data["on"]
			if isinstance(data.get("state"), str):
				return data["state"].strip().upper() == "ON"
	except Exception:
		text = payload.decode("utf-8", errors="ignore").strip().upper()
		return text in ("ON", "TRUE", "1")
	return False

def extract_device_id_from_topic(topic: str) -> str:
	parts = topic.split("/")
	if len(parts) >= 3:
		return parts[-2]
	return "unknown"

def publish_status(client: mqtt.Client, device_id: str, on: bool) -> None:
	payload = json.dumps({"on": on})
	client.publish(status_topic(device_id), payload, qos=1, retain=False)

def on_connect(client: mqtt.Client, userdata, flags, rc):
	print(f"[MQTT] Connected with result code {rc}")
	client.subscribe(cmd_topic_filter(), qos=1)
	print(f"[MQTT] Subscribed to: {cmd_topic_filter()}")
	# Publish initial states
	for device_id, on in STATE.items():
		publish_status(client, device_id, on)

def on_message(client: mqtt.Client, userdata, msg: mqtt.MQTTMessage):
	try:
		device_id = extract_device_id_from_topic(msg.topic)
		next_on = parse_on_from_payload(msg.payload or b"")
		print(f"[MQTT] CMD topic={msg.topic} device={device_id} on={next_on}")
		set_device_state(device_id, next_on)
		publish_status(client, device_id, next_on)
	except Exception as e:
		print(f"[ERROR] Failed to process message: {e}")

def on_disconnect(client: mqtt.Client, userdata, rc):
	print(f"[MQTT] Disconnected (rc={rc})")

def require_env(v: str, name: str) -> str:
	if v.strip() == "":
		raise RuntimeError(f"Missing required environment variable: {name}")
	return v

def main():
	
	require_env(AWS_IOT_ENDPOINT, "AWS_IOT_ENDPOINT")
	require_env(AWS_IOT_CA_PATH, "AWS_IOT_CA_PATH")
	require_env(AWS_IOT_CERT_PATH, "AWS_IOT_CERT_PATH")
	require_env(AWS_IOT_KEY_PATH, "AWS_IOT_KEY_PATH")

	gpio_setup()

	client = mqtt.Client(client_id=AWS_IOT_CLIENT_ID, clean_session=True)
	client.tls_set(
		ca_certs=AWS_IOT_CA_PATH,
		certfile=AWS_IOT_CERT_PATH,
		keyfile=AWS_IOT_KEY_PATH,
	)
	client.on_connect = on_connect
	client.on_message = on_message
	client.on_disconnect = on_disconnect

	def handle_sigterm(signum, frame):
		print("Shutting down...")
		try:
			client.disconnect()
		except Exception:
			pass
		if IS_PI:
			GPIO.cleanup()
		sys.exit(0)

	signal.signal(signal.SIGINT, handle_sigterm)
	signal.signal(signal.SIGTERM, handle_sigterm)

	print(f"[MQTT] Connecting to {AWS_IOT_ENDPOINT}:{AWS_IOT_PORT} as {AWS_IOT_CLIENT_ID}")
	client.connect(AWS_IOT_ENDPOINT, port=AWS_IOT_PORT, keepalive=60)
	client.loop_forever()

if __name__ == "__main__":
	main()


