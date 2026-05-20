/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import proj4 from 'proj4';
import { CRSDefinition, CRSIdentity } from './types';

export const CRS_LIST: CRSDefinition[] = [
  {
    code: 'EPSG:4326',
    name: 'WGS 84 (Geographic)',
    proj4def: '+proj=longlat +datum=WGS84 +no_defs',
    unit: 'degree',
    description: 'Standard latitude/longitude coordinates used by GPS & GeoJSON.'
  },
  {
    code: 'EPSG:3857',
    name: 'WGS 84 / Pseudo-Mercator',
    proj4def: '+proj=merc +a=6378137 +b=6378137 +lat_ts=0.0 +lon_0=0.0 +x_0=0.0 +y_0=0 +k=1.0 +units=m +nadgrids=@null +wktext +no_defs',
    unit: 'meter',
    description: 'Spherical Mercator used by Google Maps, OpenStreetMap, Mapbox.'
  },
  {
    code: 'EPSG:27700',
    name: 'OSGB36 / British National Grid',
    proj4def: '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +datum=OSGB36 +units=m +no_defs',
    unit: 'meter',
    description: 'National grid projection for Great Britain.'
  },
  {
    code: 'EPSG:32630',
    name: 'UTM Zone 30N (WGS 84)',
    proj4def: '+proj=utm +zone=30 +datum=WGS84 +units=m +no_defs',
    unit: 'meter',
    description: 'Universal Transverse Mercator for UK West, Spain, West Africa.'
  },
  {
    code: 'EPSG:32631',
    name: 'UTM Zone 31N (WGS 84)',
    proj4def: '+proj=utm +zone=31 +datum=WGS84 +units=m +no_defs',
    unit: 'meter',
    description: 'UTM Zone covering London, Paris, Western Europe.'
  },
  {
    code: 'EPSG:32632',
    name: 'UTM Zone 32N (WGS 84)',
    proj4def: '+proj=utm +zone=32 +datum=WGS84 +units=m +no_defs',
    unit: 'meter',
    description: 'UTM Zone covering Germany, Italy, Central Europe.'
  },
  {
    code: 'EPSG:32633',
    name: 'UTM Zone 33N (WGS 84)',
    proj4def: '+proj=utm +zone=33 +datum=WGS84 +units=m +no_defs',
    unit: 'meter',
    description: 'UTM Zone covering Central Europe, Scandinavia, Italy.'
  },
  {
    code: 'EPSG:32634',
    name: 'UTM Zone 34N (WGS 84)',
    proj4def: '+proj=utm +zone=34 +datum=WGS84 +units=m +no_defs',
    unit: 'meter',
    description: 'UTM Zone covering Eastern Europe, Poland, Greece.'
  },
  {
    code: 'EPSG:32635',
    name: 'UTM Zone 35N (WGS 84)',
    proj4def: '+proj=utm +zone=35 +datum=WGS84 +units=m +no_defs',
    unit: 'meter',
    description: 'UTM Zone covering Turkey, Ukraine, Middle East.'
  },
  {
    code: 'EPSG:2263',
    name: 'NAD83 / New York Long Island State Plane',
    proj4def: '+proj=lcc +lat_1=41.03333333333333 +lat_2=40.66666666666666 +lat_0=40.16666666666666 +lon_0=-74 +x_0=300000.0000000001 +y_0=0 +ellps=GRS80 +datum=NAD83 +to_meter=0.3048006096012192 +no_defs',
    unit: 'foot',
    description: 'State Plane coordinate system for Long Island, New York (US Feet).'
  }
];

// Initialize all projections in proj4
CRS_LIST.forEach(crs => {
  proj4.defs(crs.code, crs.proj4def);
});

// Provide standard names too
proj4.defs('EPSG:4326', '+proj=longlat +datum=WGS84 +no_defs');

/**
 * Transforms a single coordinate pair [x, y] or [x, y, z] from source CRS to target CRS
 */
export function transformCoordinate(
  coords: number[],
  fromCRS: string,
  toCRS: string
): number[] {
  if (fromCRS === toCRS) return [...coords];
  
  try {
    const [x, y, z] = coords;
    // proj4 expects [longitude, latitude] (x = long, y = lat)
    const result = proj4(fromCRS, toCRS, [x, y]);
    if (typeof z === 'number') {
      return [result[0], result[1], z];
    }
    return result;
  } catch (err) {
    console.error(`Failed to project coordinates from ${fromCRS} to ${toCRS}:`, err);
    return [...coords];
  }
}

/**
 * Recursively projects coordinates inside a GeoJSON coordinate geometry structure
 */
function traverseAndProject(coords: any, depth: number, fromCRS: string, toCRS: string): any {
  if (depth === 0) {
    // Coords is [x, y] or [x, y, z]
    if (Array.isArray(coords) && typeof coords[0] === 'number') {
      return transformCoordinate(coords, fromCRS, toCRS);
    }
    return coords;
  }
  
  if (Array.isArray(coords)) {
    return coords.map(item => traverseAndProject(item, depth - 1, fromCRS, toCRS));
  }
  return coords;
}

/**
 * Determines coordinates depth based on Geometry Type
 */
function getGeometryDepth(type: string): number {
  switch (type) {
    case 'Point':
      return 0; // [x, y]
    case 'MultiPoint':
    case 'LineString':
      return 1; // [[x, y], ...]
    case 'MultiLineString':
    case 'Polygon':
      return 2; // [[[x, y], ...], ...]
    case 'MultiPolygon':
      return 3; // [[[[x, y], ...], ...], ...]
    default:
      return 0;
  }
}

/**
 * Reprojects a GeoJSON Geometry object in place or returns a clone
 */
export function reprojectGeometry(
  geometry: any,
  fromCRS: string,
  toCRS: string
): any {
  if (!geometry || fromCRS === toCRS) return geometry;
  
  const cloned = JSON.parse(JSON.stringify(geometry));
  
  if (cloned.type === 'GeometryCollection') {
    if (Array.isArray(cloned.geometries)) {
      cloned.geometries = cloned.geometries.map((geom: any) =>
        reprojectGeometry(geom, fromCRS, toCRS)
      );
    }
    return cloned;
  }
  
  const depth = getGeometryDepth(cloned.type);
  if (cloned.coordinates) {
    cloned.coordinates = traverseAndProject(cloned.coordinates, depth, fromCRS, toCRS);
  }
  
  return cloned;
}

/**
 * Reprojects a whole GeoJSON Feature, FeatureCollection, or Geometry from fromCRS to toCRS
 */
export function reprojectGeoJSON(
  geojson: any,
  fromCRS: string,
  toCRS: string
): any {
  if (!geojson || fromCRS === toCRS) return geojson;
  
  const cloned = JSON.parse(JSON.stringify(geojson));
  
  if (cloned.type === 'FeatureCollection') {
    if (Array.isArray(cloned.features)) {
      cloned.features = cloned.features.map((feature: any) => {
        feature.geometry = reprojectGeometry(feature.geometry, fromCRS, toCRS);
        return feature;
      });
    }
    return cloned;
  } else if (cloned.type === 'Feature') {
    cloned.geometry = reprojectGeometry(cloned.geometry, fromCRS, toCRS);
    return cloned;
  } else if (
    ['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon', 'GeometryCollection'].includes(
      cloned.type
    )
  ) {
    return reprojectGeometry(cloned, fromCRS, toCRS);
  }
  
  return cloned;
}
