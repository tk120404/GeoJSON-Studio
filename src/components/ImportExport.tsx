/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Upload, Download, Copy, Check, FileJson, Sparkles, MapIcon, Compass } from 'lucide-react';

interface ImportExportProps {
  geojson: any;
  onGeoJSONChange: (newGeoJSON: any) => void;
}

export default function ImportExport({ geojson, onGeoJSONChange }: ImportExportProps) {
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const features = geojson?.features || [];

  // Compute Statistics details from active GeoJSON state
  const pointCount = features.filter((f: any) => f?.geometry?.type === 'Point' || f?.geometry?.type === 'MultiPoint').length;
  const lineCount = features.filter((f: any) => f?.geometry?.type === 'LineString' || f?.geometry?.type === 'MultiLineString').length;
  const polygonCount = features.filter((f: any) => f?.geometry?.type === 'Polygon' || f?.geometry?.type === 'MultiPolygon').length;
  const otherCount = features.length - (pointCount + lineCount + polygonCount);

  // Bounds limits calculation
  let minLng = 180, maxLng = -180, minLat = 90, maxLat = -90;
  let hasCoords = false;

  const checkAndExtend = (lng: number, lat: number) => {
    if (typeof lng === 'number' && typeof lat === 'number') {
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      hasCoords = true;
    }
  };

  const traverseCoordinatesForBounds = (arr: any) => {
    if (Array.isArray(arr) && typeof arr[0] === 'number') {
      checkAndExtend(arr[0], arr[1]);
    } else if (Array.isArray(arr)) {
      arr.forEach(traverseCoordinatesForBounds);
    }
  };

  features.forEach((feature: any) => {
    if (feature?.geometry?.coordinates) {
      traverseCoordinatesForBounds(feature.geometry.coordinates);
    }
  });

  // Export & Download handler
  const handleDownload = () => {
    try {
      const stringified = JSON.stringify(geojson, null, 2);
      const blob = new Blob([stringified], { type: 'application/geo+json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'map.geojson');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to download GeoJSON file', err);
    }
  };

  // Copy to Clipboard handler
  const handleCopyToClipboard = () => {
    try {
      const stringified = JSON.stringify(geojson, null, 2);
      navigator.clipboard.writeText(stringified).then(() => {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2500);
      });
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  };

  // Drag and drop events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const parseAndLoadText = (rawText: string) => {
    try {
      const parsed = JSON.parse(rawText);
      // Normalize imported shape layers to a robust standard FeatureCollection
      let normalized = parsed;
      if (parsed.type !== 'FeatureCollection') {
        if (parsed.type === 'Feature') {
          normalized = { type: 'FeatureCollection', features: [parsed] };
        } else if (parsed.coordinates) {
          // It is a naked Geometry
          normalized = {
            type: 'FeatureCollection',
            features: [{ type: 'Feature', geometry: parsed, properties: {} }],
          };
        } else if (Array.isArray(parsed)) {
          // Array of features
          normalized = { type: 'FeatureCollection', features: parsed };
        }
      }
      onGeoJSONChange(normalized);
    } catch (err: any) {
      alert(`Invalid GeoJSON/JSON file: ${err.message}`);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          parseAndLoadText(event.target.result as string);
        }
      };
      reader.readAsText(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          parseAndLoadText(event.target.result as string);
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-transparent overflow-y-auto p-4 gap-5 select-none font-sans text-slate-200" id="import-export-root">
      
      {/* SECTION 1: Drag-and-Drop Loader */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all duration-300 ${
          dragActive
            ? 'border-indigo-500 bg-white/15 scale-[0.99] shadow-xl'
            : 'border-white/10 hover:border-indigo-500/50 hover:bg-white/10 bg-white/5'
        }`}
        id="drag-drop-zone"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".geojson,.json"
          onChange={handleFileChange}
          className="hidden"
          id="hidden-file-upload-input"
        />
        <Upload className={`w-8 h-8 transition-transform duration-300 ${dragActive ? 'text-indigo-400 animate-bounce' : 'text-slate-400'}`} />
        <span className="text-xs font-bold text-slate-200">
          Drag & Drop or click to load file
        </span>
        <span className="text-[10px] text-slate-500 font-mono font-medium">
          Supports .geojson and standard .json spatial formats
        </span>
      </div>

      {/* SECTION 2: Import / Export Action Buttons */}
      <div className="grid grid-cols-2 gap-3" id="import-export-actions-grid">
        <button
          onClick={handleCopyToClipboard}
          className="flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold rounded-xl bg-white/10 border border-white/10 text-slate-200 hover:bg-white/15 shadow-lg backdrop-blur-md transition-all active:scale-95 cursor-pointer"
          id="btn-copy-geojson"
        >
          {copySuccess ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-indigo-300" />
              <span>Copy GeoJSON</span>
            </>
          )}
        </button>

        <button
          onClick={handleDownload}
          className="flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer"
          id="btn-download-geojson"
        >
          <Download className="w-3.5 h-3.5 text-white/90" />
          <span>Save File</span>
        </button>
      </div>

      {/* SECTION 3: Spatial Analytical Counters */}
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3" id="analytics-overview-card">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2">
          <Sparkles className="w-4.5 h-4.5 text-indigo-400" />
          <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase">Drawn Dataset Analytics</h3>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-sans">
          
          <div className="p-2.5 bg-slate-950/40 border border-white/5 rounded-xl flex flex-col gap-0.5" id="stats-box-points">
            <span className="text-slate-500 text-[9px] font-bold uppercase">Points</span>
            <span className="font-bold text-white text-base">{pointCount}</span>
          </div>

          <div className="p-2.5 bg-slate-950/40 border border-white/5 rounded-xl flex flex-col gap-0.5" id="stats-box-paths">
            <span className="text-slate-500 text-[9px] font-bold uppercase">Polylines</span>
            <span className="font-bold text-white text-base">{lineCount}</span>
          </div>

          <div className="p-2.5 bg-slate-950/40 border border-white/5 rounded-xl flex flex-col gap-0.5" id="stats-box-polygons">
            <span className="text-slate-500 text-[9px] font-bold uppercase">Polygons</span>
            <span className="font-bold text-white text-base">{polygonCount}</span>
          </div>

          <div className="p-2.5 bg-slate-950/40 border border-white/5 rounded-xl flex flex-col gap-0.5" id="stats-box-others">
            <span className="text-slate-500 text-[9px] font-bold uppercase">Others (Colls)</span>
            <span className="font-bold text-white text-base">{otherCount}</span>
          </div>

        </div>
      </div>

      {/* SECTION 4: Coordinate Bounding Box Limits */}
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3" id="bbox-overview-card">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2">
          <Compass className="w-4.5 h-4.5 text-purple-400" />
          <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase">Bounding Box Extent (BBOX)</h3>
        </div>

        {hasCoords ? (
          <div className="flex flex-col gap-2 text-[10px] font-mono bg-slate-950/40 border border-white/5 rounded-xl p-2.5 text-slate-300" id="bbox-values">
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-slate-500 font-sans">West Lng (Min X)</span>
              <span className="font-bold text-white">{minLng.toFixed(6)}°</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-slate-500 font-sans">South Lat (Min Y)</span>
              <span className="font-bold text-white">{minLat.toFixed(6)}°</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-slate-500 font-sans">East Lng (Max X)</span>
              <span className="font-bold text-white">{maxLng.toFixed(6)}°</span>
            </div>
            <div className="flex justify-between pb-0.5">
              <span className="text-slate-500 font-sans">North Lat (Max Y)</span>
              <span className="font-bold text-white">{maxLat.toFixed(6)}°</span>
            </div>
          </div>
        ) : (
          <div className="p-4 text-center text-slate-500 text-xs font-sans italic" id="bbox-empty">
            No geometry drawn coordinates yet to derive bbox extent boundaries.
          </div>
        )}
      </div>

    </div>
  );
}
