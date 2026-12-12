import mongoose, { Schema, type Document } from 'mongoose';
import { DEFAULT_SITE_SETTINGS, type LandingContent } from '../../../shared/constants/index.js';

export interface ISiteSetting extends Document {
  key: string;
  siteName: string;
  heroHeadline: string;
  heroSubheadline: string;
  announcementBanner: string;
  announcementEnabled: boolean;
  maintenanceBanner: string;
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  defaultAiMode: 'offline_rules' | 'online_adapter';
  landingContent: LandingContent;
  updatedBy?: mongoose.Types.ObjectId;
}

const siteSettingSchema = new Schema<ISiteSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    siteName: { type: String, default: DEFAULT_SITE_SETTINGS.siteName },
    heroHeadline: {
      type: String,
      default: DEFAULT_SITE_SETTINGS.heroHeadline,
    },
    heroSubheadline: {
      type: String,
      default: DEFAULT_SITE_SETTINGS.heroSubheadline,
    },
    announcementBanner: {
      type: String,
      default: DEFAULT_SITE_SETTINGS.announcementBanner,
    },
    announcementEnabled: { type: Boolean, default: true },
    maintenanceBanner: { type: String, default: '' },
    maintenanceMode: { type: Boolean, default: false },
    allowNewRegistrations: { type: Boolean, default: true },
    defaultAiMode: {
      type: String,
      enum: ['offline_rules', 'online_adapter'],
      default: 'offline_rules',
    },
    landingContent: {
      type: Schema.Types.Mixed,
      default: () => DEFAULT_SITE_SETTINGS.landingContent,
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const SiteSetting = mongoose.model<ISiteSetting>('SiteSetting', siteSettingSchema);
