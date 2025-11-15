import fs from 'node:fs';
import path from 'node:path';
import mqtt, { MqttClient, IClientOptions } from 'mqtt';

type DeviceStatusMap = Record<string, boolean>;

let clientSingleton: MqttClient | null = null;
const deviceStatus: DeviceStatusMap = {};

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value || value.trim().length === 0) {
		throw new Error(`Missing required env var: ${name}`);
	}
	return value;
}

function resolveProjectPath(rel: string): string {
	return path.resolve(process.cwd(), rel);
}

function buildOptions(): IClientOptions {
	const endpoint = requireEnv('AWS_IOT_ENDPOINT');
	const port = Number(process.env.AWS_IOT_PORT || '8883');

	const caPath = resolveProjectPath(requireEnv('AWS_IOT_CA_PATH'));
	const certPath = resolveProjectPath(requireEnv('AWS_IOT_CERT_PATH'));
	const keyPath = resolveProjectPath(requireEnv('AWS_IOT_KEY_PATH'));

	return {
		host: endpoint,
		port,
		protocol: 'mqtts',
		clientId: process.env.AWS_IOT_CLIENT_ID || `nextjs-client-${Math.random().toString(16).slice(2)}`,
		ca: fs.readFileSync(caPath),
		cert: fs.readFileSync(certPath),
		key: fs.readFileSync(keyPath),
		rejectUnauthorized: true,
		keepalive: 60,
	};
}

function subscribeFilter(): string {
    const base = process.env.AWS_IOT_TOPIC_PREFIX || 'shu/cs/lab3/devices';
    return process.env.AWS_IOT_SUBSCRIBE_FILTER || `${base}/#`;
}

function deviceStatusTopic(deviceId: string): string {
	const base = process.env.AWS_IOT_TOPIC_PREFIX || 'shu/cs/lab3/devices';
	const statusSuffix = process.env.AWS_IOT_STATUS_SUFFIX || 'status';
	return `${base}/${deviceId}/${statusSuffix}`;
}

function deviceCmdTopic(deviceId: string): string {
	const base = process.env.AWS_IOT_TOPIC_PREFIX || 'shu/cs/lab3/devices';
	const cmdSuffix = process.env.AWS_IOT_CMD_SUFFIX || 'cmd';
	return `${base}/${deviceId}/${cmdSuffix}`;
}

export function getClient(): MqttClient {
	if (clientSingleton) return clientSingleton;

	const options = buildOptions();
	const client = mqtt.connect(options);

    client.on('connect', () => {
        const filter = subscribeFilter();
        client.subscribe(filter, { qos: 1 }, (err) => {
            if (err) {
                console.error('MQTT subscribe error:', err);
            } else {
                console.log('Subscribed to topic filter:', filter);
            }
        });
    });

    client.on('message', (topic, payload) => {
        try {
            console.log('[MQTT][IN]', topic, payload.toString('utf-8'));
        } catch {}


        try {
            const parts = topic.split('/');
            const last = parts.at(-1) || '';
            const secondLast = parts.at(-2) || '';

     
            const isStatus = last.toLowerCase() === 'status' || last.toLowerCase() === 'state';
            if (!isStatus) {
                return; 
            }

            const deviceId = secondLast || 'unknown';
            let on = false;

            try {
                const data = JSON.parse(payload.toString('utf-8')) as any;
                if (typeof data?.on === 'boolean') {
                    on = data.on;
                } else if (typeof data?.state === 'string') {
                    on = data.state.toUpperCase() === 'ON';
                }
            } catch {
                const s = payload.toString('utf-8').trim().toUpperCase();
                on = s === 'ON' || s === 'TRUE' || s === '1';
            }

            deviceStatus[deviceId] = on;
        } catch (e) {
            console.error('Failed to parse status message', e);
        }
    });

	client.on('error', (e) => {
		console.error('MQTT error:', e);
	});

	client.on('close', () => {
		console.warn('MQTT connection closed');
	});

	clientSingleton = client;
	return client;
}

export async function publishToggle(deviceId: string, on: boolean): Promise<void> {
	const client = getClient();
	const topic = deviceCmdTopic(deviceId);
	const payload = JSON.stringify({ on });

	await new Promise<void>((resolve, reject) => {
		client.publish(topic, payload, { qos: 1 }, (err) => {
			if (err) return reject(err);
			resolve();
		});
	});


	deviceStatus[deviceId] = on;
}

export function getStatuses(): DeviceStatusMap {
	return deviceStatus;
}