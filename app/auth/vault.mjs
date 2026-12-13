// 凭据入口：唯一的持久化点是系统凭据管理器，明文绝不落到应用数据目录。
const impl = (await import(process.platform === 'win32' ? './vault.windows.mjs' : './vault.macos.mjs')).default;
export default impl;
export const KEYS = { quark: 'rage4k.quark.cookie', admin: 'rage4k.openlist.admin' };
