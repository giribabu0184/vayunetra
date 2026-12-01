# VayuNetra Low-Cost Hardware Sensor Integration

This directory defines the JSON schema and example payload for connecting a low-cost particulate matter sensor node (such as an **ESP32 + PMS5003/SDS011 + DHT22/BME280** station) to VayuNetra's validation API.

## Indicative Hardware Components & Budget Disclaimer

- **Microcontroller:** ESP32 DevKit v1 (~₹450–₹650)
- **Particulate Sensor:** Plantower PMS5003 or Nova SDS011 (~₹1,200–₹2,200)
- **Temp/Humidity Sensor:** DHT22 or BME280 (~₹250–₹500)
- **Enclosure, Wiring & 5V Power Supply:** (~₹350–₹600)

> **Important Budget & Accuracy Notice:** While a minimal prototype can target roughly **₹3,000 or less** depending on local component availability, a calibrated optical PM sensor and weatherproof enclosure may exceed ₹3,000 depending on supplier and quality. Low-cost optical particulate sensors also exhibit humidity-induced hygroscopic growth bias and require co-located calibration against reference monitors before regulatory or clinical use.

## Endpoint

`POST /api/sensors/ingest`

See [`sensor_schema.json`](./sensor_schema.json) and [`example_sensor_payload.json`](./example_sensor_payload.json).
