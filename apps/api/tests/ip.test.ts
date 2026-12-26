import { describe, expect, it } from "vitest";
import { publicNetwork } from "../src/shared/utils/ip";

describe("publicNetwork", () => {
  it("um IPv4 conta sozinho, também quando vem escrito como IPv6", () => {
    expect(publicNetwork("203.0.113.7")).toBe("203.0.113.7");
    expect(publicNetwork("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("os endereços do mesmo /64 são a mesma ligação, escritos de qualquer forma", () => {
    const network = publicNetwork("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    expect(network).toBe("2001:db8:1:2::/64");
    for (const same of ["2001:db8:1:2::1", "2001:0DB8:0001:0002::ffff"]) expect(publicNetwork(same)).toBe(network);
    expect(publicNetwork("2001:db8:1:3::1")).not.toBe(network);
    expect(publicNetwork("2001:db8::1")).toBe("2001:db8:0:0::/64");
  });

  it("endereços internos, desconhecidos ou inválidos não contam", () => {
    for (const ip of ["10.1.2.3", "172.16.0.1", "192.168.1.1", "127.0.0.1", "::ffff:10.0.0.1", "100.64.0.1", "::1", "fd00::1", "fe80::1%eth0", "", "x", undefined]) {
      expect(publicNetwork(ip)).toBeNull();
    }
  });
});
