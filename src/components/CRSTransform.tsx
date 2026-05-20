/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Compass, RefreshCw, Layers, ArrowLeftRight, Check, AlertCircle } from 'lucide-react';
import { CRS_LIST, reprojectGeoJSON, transformCoordinate } from '../crs';
import { CRSIdentity } from '../types';

interface CRSTransformProps {
  geojson: any;
  onGeoJSONChange: (newGeoJSON: any) => void;
  selectedFeatureId: string | null;
}

export default function CRSTransform({
  geojson,
  onGeoJSONChange,
  selectedFeatureId,
}: CRSTransformProps) {
  // Whole Dataset Projection states
  const [fromCRS, setFromCRS] = useState<CRSIdentity>('EPSG:4326');
  const [toCRS, setToCRS] = useState<CRSIdentity>('EPSG:3857');
  const [isProjecting, setIsProjecting] = useState<boolean>(false);
  const [transformSuccess, setTransformSuccess] = useState<boolean>(false);

  // Single Coordinate Inspector states
  const [inspectorLat, setInspectorLat] = useState<string>('51.5050');
  const [inspectorLng, setInspectorLng] = useState<string>('-0.0900');

  // Find selected feature centroid or coords if active
  const selectedFeature = geojson?.features?.find((f: any) => f.id === selectedFeatureId);
  const selectedCoords = selectedFeature?.geometry?.coordinates;

  // Derive point or representative coords to populate inspector
  let defaultCoordsDesc = 'No Shape Selected';
  let coordsToInspect = [parseFloat(inspectorLng), parseFloat(inspectorLat)];

  if (selectedFeature && selectedCoords) {
    if (selectedFeature.geometry.type === 'Point' && Array.isArray(selectedCoords)) {
      coordsToInspect = [selectedCoords[0], selectedCoords[1]];
      defaultCoordsDesc = `Selected Point (${selectedFeatureId?.substring(0, 6)})`;
    } else {
      // Find average of bounds / centroid logic or just pick first position
      try {
        const flatCoords: number[][] = [];
        const extract = (arr: any) => {
          if (Array.isArray(arr) && typeof arr[0] === 'number') {
            flatCoords.push(arr);
          } else if (Array.isArray(arr)) {
            arr.forEach(extract);
          }
        };
        extract(selectedCoords);
        if (flatCoords.length > 0) {
          coordsToInspect = flatCoords[0];
          defaultCoordsDesc = `Shape's First Vertex (${selectedFeatureId?.substring(0, 6)})`;
        }
      } catch (err) {
        // Fallback
      }
    }
  }

  // Handle Full Dataset Transformation
  const handleDatasetReprojection = (e: React.FormEvent) => {
    e.preventDefault();
    if (fromCRS === toCRS) return;

    setIsProjecting(true);
    setTransformSuccess(false);

    setTimeout(() => {
      try {
        const reprojected = reprojectGeoJSON(geojson, fromCRS, toCRS);
        onGeoJSONChange(reprojected);
        setTransformSuccess(true);
        setTimeout(() => setTransformSuccess(false), 3500);
      } catch (err) {
        console.error('Failed to reproject dataset', err);
      } finally {
        setIsProjecting(false);
      }
    }, 400);
  };

  // Swap CRS selection
  const handleSwapCRS = () => {
    const temp = fromCRS;
    setFromCRS(toCRS);
    setToCRS(temp);
  };

  return (
    <div className="flex flex-col h-full bg-transparent overflow-y-auto p-4 gap-5 select-none font-sans text-slate-200" id="crs-transform-root">
      
      {/* SECTION 1: Full Dataset Reprojection Card */}
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3.5" id="crs-reproject-card">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2.5">
          <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin-slow" />
          <div>
            <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase">Dataset Reprojection Converter</h3>
            <p className="text-[10px] text-slate-400">Transform raw coordinates of all shapes inside the current GeoJSON file.</p>
          </div>
        </div>

        <form onSubmit={handleDatasetReprojection} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center relative">
            
            {/* From CRS SELECT */}
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Source CRS</label>
              <select
                value={fromCRS}
                onChange={(e) => setFromCRS(e.target.value as CRSIdentity)}
                className="bg-slate-950/60 hover:bg-slate-950 text-xs text-slate-200 font-bold px-2.5 py-2 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 transition"
                id="select-from-crs"
              >
                {CRS_LIST.map(crs => (
                  <option key={crs.code} value={crs.code} className="bg-slate-950 text-slate-200">
                    {crs.code} - {crs.name.substring(0, 15)}...
                  </option>
                ))}
              </select>
            </div>

            {/* Middle swap button */}
            <div className="absolute left-1/2 top-11 -translate-x-1/2 -translate-y-1/2 z-10 hidden sm:block">
              <button
                type="button"
                onClick={handleSwapCRS}
                className="p-1.5 bg-white/15 border border-white/10 rounded-full text-slate-300 hover:text-white shadow hover:bg-white/20 active:scale-95 transition"
                title="Swap source and target reference systems"
                id="btn-swap-crs"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-300" />
              </button>
            </div>

            {/* To CRS SELECT */}
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Target CRS</label>
              <select
                value={toCRS}
                onChange={(e) => setToCRS(e.target.value as CRSIdentity)}
                className="bg-slate-950/60 hover:bg-slate-950 text-xs text-slate-200 font-bold px-2.5 py-2 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 transition"
                id="select-to-crs"
              >
                {CRS_LIST.map(crs => (
                  <option key={crs.code} value={crs.code} className="bg-slate-950 text-slate-200">
                    {crs.code} - {crs.name.substring(0, 15)}...
                  </option>
                ))}
              </select>
            </div>

          </div>

          <div className="text-[10px] bg-white/5 border border-white/5 rounded-xl p-2.5 leading-relaxed text-slate-400 mb-1">
            <span className="font-bold block text-slate-300 mb-0.5">Note on Map Displays:</span>
            Web base maps strictly require standard WGS 84 (EPSG:4326) coordinates to display visuals. Transforming your file to other metrics (like UTM or OSGB) will adjust the raw coordinate numbers in the JSON editor, but standard Leaflet will temporarily re-project them back to display preview positions details on-screen.
          </div>

          <button
            type="submit"
            disabled={isProjecting || fromCRS === toCRS}
            className={`w-full flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold rounded-lg transition-transform active:scale-95 cursor-pointer ${
              fromCRS === toCRS
                ? 'bg-white/5 text-slate-500 border border-white/5 cursor-not-allowed'
                : 'bg-gradient-to-tr from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20'
            }`}
            id="btn-transform-crs-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isProjecting ? 'animate-spin' : ''}`} />
            {isProjecting ? 'Re-projecting Coordinates...' : 'Reproject Entire File'}
          </button>

          {transformSuccess && (
            <div className="bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 text-xs rounded-xl p-2.5 flex items-center gap-2" id="alert-transformation-success">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Dataset reprojected successfully from {fromCRS} to {toCRS}! Check raw coordinates in the source tab.</span>
            </div>
          )}
        </form>
      </div>

      {/* SECTION 2: Coordinate Inspector Table */}
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3.5 flex-1 min-h-[300px]" id="coordinate-inspector-card">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2.5">
          <Compass className="w-5 h-5 text-purple-400" />
          <div>
            <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase">Real-Time Projections Inspector</h3>
            <p className="text-[10px] text-slate-400">Compare coordinates for the selected map vertex in various reference systems.</p>
          </div>
        </div>

        {/* Input panel defaults */}
        {!selectedFeature && (
          <div className="grid grid-cols-2 gap-2 bg-slate-950/40 border border-white/5 p-2 rounded-xl">
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wide">Latitude (Y)</span>
              <input
                type="number"
                value={inspectorLat}
                step="0.0001"
                onChange={(e) => setInspectorLat(e.target.value)}
                className="bg-slate-950/60 border border-white/10 text-xs px-2.5 py-1.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono text-slate-100 placeholder-slate-600"
                id="crs-manual-lat-input"
              />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wide">Longitude (X)</span>
              <input
                type="number"
                value={inspectorLng}
                step="0.0001"
                onChange={(e) => setInspectorLng(e.target.value)}
                className="bg-slate-950/60 border border-white/10 text-xs px-2.5 py-1.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono text-slate-100 placeholder-slate-600"
                id="crs-manual-lng-input"
              />
            </div>
          </div>
        )}

        <div className="text-[10px] text-slate-300 bg-white/5 border border-white/5 p-2.5 rounded-xl shadow-inner" id="inspector-coords-header">
          🕵️‍♂️ Active Target: <strong className="text-white font-sans">{defaultCoordsDesc}</strong>
          <div className="font-mono mt-1 text-slate-100 font-semibold bg-slate-950/40 border border-white/5 px-2 py-1.5 rounded-lg">
            Lng (X): {coordsToInspect[0].toFixed(6)} | Lat (Y): {coordsToInspect[1].toFixed(6)}
          </div>
        </div>

        {/* Projections Matrix Grid List */}
        <div className="flex-1 overflow-y-auto border border-white/10 rounded-xl divide-y divide-white/5 text-xs min-h-[140px] bg-slate-950/20" id="matrix-reprojections-rows">
          {CRS_LIST.map((crs) => {
            // Proj4 conversion
            const result = transformCoordinate([coordsToInspect[0], coordsToInspect[1]], 'EPSG:4326', crs.code);
            const unitSuffix = crs.unit === 'degree' ? '°' : crs.unit === 'foot' ? ' ft' : ' m';
            
            return (
              <div key={crs.code} className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 hover:bg-white/5 transition" id={`crs-row-${crs.code}`}>
                {/* CRS Label */}
                <div className="max-w-[45%]">
                  <span className="font-bold text-slate-200 font-mono">{crs.code}</span>
                  <p className="text-[9px] text-slate-400 leading-tight truncate font-bold font-sans" title={crs.name}>
                    {crs.name}
                  </p>
                </div>
                {/* Projected Values */}
                <div className="text-right font-mono text-slate-400 bg-slate-950/40 px-2.5 py-1.5 rounded-lg border border-white/5 text-[10px]">
                  <span className="font-bold text-slate-100">{result[0].toFixed(crs.unit === 'degree' ? 5 : 2)}</span>{unitSuffix} (X)
                  <span className="inline-block mx-1.5 text-white/10">|</span>
                  <span className="font-bold text-slate-100">{result[1].toFixed(crs.unit === 'degree' ? 5 : 2)}</span>{unitSuffix} (Y)
                </div>
              </div>
            );
          })}
        </div>

      </div>

    </div>
  );
}
