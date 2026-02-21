/**
 * Datadog on-demand monthly pricing (as of Feb 2026).
 *
 * Each entry maps a product key to:
 *   - price : dollar amount per unit per month
 *   - unit  : human-readable billing unit
 *   - per   : divisor applied to the raw page value before multiplying by price
 *             e.g. "per million" → 1_000_000, "per GB" → 1 (page already shows GB)
 *   - pageLabels : possible text strings the billing page uses to identify this product
 *
 * Prices sourced from https://www.datadoghq.com/pricing/ (on-demand tier).
 */

const DD_PRICING = {
  infra_hosts: {
    price: 18.00,
    unit: "per host / mo",
    per: 1,
    pageLabels: ["Infrastructure Hosts", "Infra Hosts"],
  },
  containers: {
    price: 1.00,
    unit: "per container / mo",
    per: 1,
    pageLabels: ["Containers"],
  },
  container_hours: {
    price: 0.002,
    unit: "per container-hr",
    per: 1,
    pageLabels: ["Container Hours"],
  },
  apm_hosts: {
    price: 36.00,
    unit: "per host / mo",
    per: 1,
    pageLabels: ["APM Hosts"],
  },
  ingested_spans: {
    price: 0.10,
    unit: "per GB / mo",
    per: 1,            // page shows GB
    pageLabels: ["Ingested Spans"],
  },
  indexed_spans: {
    price: 2.55,
    unit: "per 1M spans / mo",
    per: 1_000_000,
    pageLabels: ["Indexed Spans", "Retained Spans"],
  },
  profiled_hosts: {
    price: 23.00,
    unit: "per host / mo",
    per: 1,
    pageLabels: ["Profiled Hosts", "Continuous Profiler Hosts"],
  },
  profiled_containers: {
    price: 2.00,
    unit: "per container / mo",
    per: 1,
    pageLabels: ["Profiled Containers"],
  },
  profiled_container_hours: {
    price: 0.004,
    unit: "per container-hr",
    per: 1,
    pageLabels: ["Profiled Container Hours"],
  },
  custom_metrics: {
    price: 0.05,
    unit: "per metric / mo",
    per: 1,            // page shows count; pricing is $5 per 100 → $0.05 each
    pageLabels: ["Custom Metrics"],
  },
  ingested_custom_metrics: {
    price: 0.05,
    unit: "per metric / mo",
    per: 1,
    pageLabels: ["Ingested Custom Metrics"],
  },
  indexed_logs_15: {
    price: 2.55,
    unit: "per 1M events / mo",
    per: 1_000_000,
    pageLabels: [
      "Indexed Logs (15 Day Retention)",
      "Indexed Logs (15-Day Retention)",
      "Indexed Live Logs (15 Day)",
      "Indexed Logs",
    ],
  },
  ingested_logs: {
    price: 0.10,
    unit: "per GB / mo",
    per: 1,
    pageLabels: ["Ingested Logs", "Ingested Live Logs"],
  },
  csm_pro_hosts: {
    price: 12.00,
    unit: "per host / mo",
    per: 1,
    pageLabels: [
      "Cloud Security Management Pro Hosts",
      "CSM Pro Hosts",
      "Cloud Security Management Hosts",
    ],
  },
  dbm_hosts: {
    price: 84.00,
    unit: "per host / mo",
    per: 1,
    pageLabels: ["DBM Hosts", "Database Monitoring Hosts"],
  },
  iot_devices: {
    price: 7.20,
    unit: "per device / mo",
    per: 1,
    pageLabels: ["IoT Devices"],
  },
  usm_hosts: {
    price: 18.00,
    unit: "per host / mo",
    per: 1,
    pageLabels: ["USM Hosts", "Universal Service Monitoring Hosts"],
  },
};
