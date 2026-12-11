import { SystemSetting, DEFAULT_SETTINGS, type ISystemSetting } from '../models';

export async function getSettings(): Promise<ISystemSetting> {
    const existing = await SystemSetting.findOne({ key: 'global' });
    if (existing) return existing;
    return SystemSetting.create(DEFAULT_SETTINGS);
}
