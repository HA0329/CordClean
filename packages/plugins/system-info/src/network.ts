/** 网络接口摘要（只读 os.networkInterfaces；不联网、不执行命令）。 */
import os from 'node:os'

export interface NetworkSummary {
  count: number
  names: string[]
  primary?: { name: string; address: string; mac: string }
}

const VIRTUAL_NAME = /(virtual|vethernet|vmware|virtualbox|vbox|hyper-v|wsl|docker|loopback|teredo|isatap|tunnel)/i

export function collectNetworkSummary(interfaces: ReturnType<typeof os.networkInterfaces> = os.networkInterfaces()): NetworkSummary {
  const candidates: Array<{ name: string; address: string; mac: string }> = []
  const names: string[] = []
  for (const [name, addresses] of Object.entries(interfaces)) {
    if (!Array.isArray(addresses)) continue
    const usable = addresses.filter((address) =>
      !address.internal
      && String(address.family) === 'IPv4'
      && !address.address.startsWith('169.254.')
      && address.address !== '0.0.0.0',
    )
    if (!usable.length) continue
    if (!names.includes(name)) names.push(name)
    for (const address of usable) candidates.push({ name, address: address.address, mac: address.mac })
  }
  // 现代 JS 的 sort 稳定：保留系统返回顺序作为同优先级回退。
  candidates.sort((a, b) => Number(VIRTUAL_NAME.test(a.name)) - Number(VIRTUAL_NAME.test(b.name)))
  const primary = candidates[0]
  return { count: names.length, names, ...(primary ? { primary } : {}) }
}
