/**
 * "Home project" printed on the passport, in place of a generic membership line: the cloud native
 * project the attendee builds with or cares about most. Like a nationality, but for the ecosystem.
 */
export const STILL_EXPLORING = "Still exploring";

export const HOME_PROJECTS = [
  "Argo",
  "Backstage",
  "Buildpacks",
  "Cilium",
  "CloudEvents",
  "containerd",
  "CoreDNS",
  "Cortex",
  "Crossplane",
  "Dapr",
  "Dragonfly",
  "Envoy",
  "etcd",
  "Falco",
  "Flux",
  "gRPC",
  "Harbor",
  "Helm",
  "Istio",
  "Jaeger",
  "KEDA",
  "Keptn",
  "Knative",
  "Kubernetes",
  "KubeVirt",
  "Kyverno",
  "Linkerd",
  "Longhorn",
  "Open Policy Agent",
  "OpenTelemetry",
  "Prometheus",
  "Rook",
  "SPIFFE / SPIRE",
  "Strimzi",
  "Thanos",
  "Vitess",
  "wasmCloud",
] as const;

const BY_KEY = new Map<string, string>([...HOME_PROJECTS, STILL_EXPLORING].map((p) => [p.toLowerCase(), p]));

/** The canonical spelling of a known project, or null. */
export function canonicalHomeProject(value: string): string | null {
  return BY_KEY.get(value.trim().toLowerCase()) ?? null;
}
