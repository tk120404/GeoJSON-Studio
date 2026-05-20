/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CRSIdentity = 'EPSG:4326' | 'EPSG:3857' | 'EPSG:27700' | 'EPSG:32630' | 'EPSG:32631' | 'EPSG:32632' | 'EPSG:32633' | 'EPSG:32634' | 'EPSG:32635' | 'EPSG:2263';

export interface CRSDefinition {
  code: CRSIdentity;
  name: string;
  proj4def: string;
  unit: 'degree' | 'meter' | 'foot';
  description: string;
}

export interface MapFeatureProperty {
  key: string;
  value: any;
}

export interface GeoJSONValidationResult {
  isValid: boolean;
  error?: string;
  warning?: string;
}
