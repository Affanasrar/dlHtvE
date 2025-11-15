#!/usr/bin/env python3
import json
import os
import signal
import sys
import time
from typing import Optional

import paho.mqtt.client as mqtt
from dotenv import load_dotenv


load_dotenv() 

def getenv(name: str, default: str = "") -> str:
	val = os.getenv(name)
	return val if val is not None and val.strip() != "" else default


AWS_IOT_ENDPOINT = getenv("AWS_IOT_ENDPOINT")
AWS_IOT_PORT = int(getenv("AWS_IOT_PORT", "8883"))
AWS_IOT_CLIENT_ID = getenv("AWS_IOT_CLIENT_ID", f"local-test-subscriber-{int(time.time())}")

AWS_IOT_CA_PATH = getenv("AWS_IOT_CA_PATH", "certs/AmazonRootCA1.pem")
AWS_IOT_CERT_PATH = getenv("AWS_IOT_CERT_PATH", "certs/device-certificate.pem.crt")
AWS_IOT_KEY_PATH = getenv("AWS_IOT_KEY_PATH", "certs/private.pem.key")

TOPIC_PREFIX = getenv("AWS_IOT_TOPIC_PREFIX", "shu/cs/lab3/devices")
CMD_SUFFIX = getenv("AWS_IOT_CMD_SUFFIX", "cmd")
STATUS_SUFFIX = getenv("AWS_IOT_STATUS_SUFFIX", "status")

ECHO_STATUS = getenv("ECHO_STATUS", "true").lower() in ("1", "true", "yes", "y")

def cmd_topic_filter() -> str:
	return f"{TOPIC_PREFIX}/+/{CMD_SUFFIX}"


def status_topic(device_id: str) -> str:
	return f"{TOPIC_PREFIX}/{device_id}/{STATUS_SUFFIX}"


def extract_device_id_from_topic(topic: str) -> str:
	parts = topic.split("/")
	if len(parts) >= 3:
		return parts[-2]
	return "unknown"


def parse_on_from_payload(payload: bytes) -> Optional[bool]:
	try:
		data = json.loads(payload.decode("utf-8"))
		if isinstance(data, dict):
			if isinstance(data.get("on"), bool):
				return data["on"]
			if isinstance(data.get("state"), str):
				return data["state"].strip().upper() == "ON"
	except Exception:
		text = payload.decode("utf-8", errors="ignore").strip().upper()
		if text in ("ON", "TRUE", "1"):
			return True
		if text in ("OFF", "FALSE", "0"):
			return False
	return None


def on_connect(client: mqtt.Client, userdata, flags, rc):
	print(f"[TEST] Connected (rc={rc})")
	client.subscribe(cmd_topic_filter(), qos=1)
	print(f"[TEST] Subscribed to: {cmd_topic_filter()}")


def on_message(client: mqtt.Client, userdata, msg: mqtt.MQTTMessage):
	print(f"[TEST] Received topic={msg.topic} payload={msg.payload.decode('utf-8', errors='ignore')}")
	if not ECHO_STATUS:
		return
	device_id = extract_device_id_from_topic(msg.topic)
	on = parse_on_from_payload(msg.payload or b"")
	if on is None:
		print("[TEST] Could not parse 'on' from payload, skipping status echo")
		return
	payload = json.dumps({"on": on})
	client.publish(status_topic(device_id), payload, qos=1, retain=False)
	print(f"[TEST] Echoed status -> {status_topic(device_id)} {payload}")


def main():
	for name, val in [
		("AWS_IOT_ENDPOINT", AWS_IOT_ENDPOINT),
		("AWS_IOT_CA_PATH", AWS_IOT_CA_PATH),
		("AWS_IOT_CERT_PATH", AWS_IOT_CERT_PATH),
		("AWS_IOT_KEY_PATH", AWS_IOT_KEY_PATH),
	]:
		if not val:
			raise RuntimeError(f"Missing required environment variable: {name}")

	client = mqtt.Client(client_id=AWS_IOT_CLIENT_ID, clean_session=True)
	client.tls_set(
		ca_certs=AWS_IOT_CA_PATH,
		certfile=AWS_IOT_CERT_PATH,
		keyfile=AWS_IOT_KEY_PATH,
	)
	client.on_connect = on_connect
	client.on_message = on_message

	def handle_sigterm(signum, frame):
		print("[TEST] Shutting down...")
		try:
			client.disconnect()
		except Exception:
			pass
		sys.exit(0)

	signal.signal(signal.SIGINT, handle_sigterm)
	signal.signal(signal.SIGTERM, handle_sigterm)

	print(f"[TEST] Connecting to {AWS_IOT_ENDPOINT}:{AWS_IOT_PORT} as {AWS_IOT_CLIENT_ID}")
	client.connect(AWS_IOT_ENDPOINT, port=AWS_IOT_PORT, keepalive=60)
	client.loop_forever()


if __name__ == "__main__":
	main()


