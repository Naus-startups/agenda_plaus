import { BlockList, isIP } from "node:net";

const INTERNAL = new BlockList();
for (const [network, prefix] of [["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], ["127.0.0.0", 8], ["169.254.0.0", 16], ["100.64.0.0", 10]] as const) {
  INTERNAL.addSubnet(network, prefix, "ipv4");
}
INTERNAL.addAddress("::1", "ipv6");
INTERNAL.addSubnet("fc00::", 7, "ipv6");
INTERNAL.addSubnet("fe80::", 10, "ipv6");

/*
 * Who an address stands for when something is counted per person: an IPv4 address, or the /64
 * of an IPv6 one, since a single connection gets the whole /64 and can use a new address for
 * every request. Null for an unknown address and for internal ones: those are a proxy of ours
 * (TRUST_PROXY not set, or wrong), and counting them would put every user in the same limit.
 */
export function publicNetwork(address: string | undefined): string | null {
  const ip = address?.split("%")[0].replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, "") ?? "";
  const version = isIP(ip);
  if (!version || INTERNAL.check(ip, version === 6 ? "ipv6" : "ipv4")) return null;
  if (version === 4) return ip;

  const [head, tail] = ip.toLowerCase().split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const after = tail ? tail.split(":") : [];
    while (groups.length + after.length < 8) groups.push("0");
    groups.push(...after);
  }
  return `${groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(":")}::/64`;
}
