/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  Map,
  Code2,
  TableProperties,
  Compass,
  UploadCloud,
  Globe,
  Activity,
  Github,
  Moon,
  Sun,
  MapPin,
} from 'lucide-react';

import MapContainer from './components/MapContainer';
import JSONEditor from './components/JSONEditor';
import TableEditor from './components/TableEditor';
import CRSTransform from './components/CRSTransform';
import ImportExport from './components/ImportExport';
import GeoTools from './components/GeoTools';

// High-fidelity preloaded sample geometry to populate the canvas initially
const INITIAL_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'india_gate_sample',
      geometry: {
        type: 'Point',
        coordinates: [77.2295, 28.6129],
      },
      properties: {
        _id: 'india_gate_sample',
        name: 'India Gate Landmark Anchor',
        description: 'Triumphal arch monument of New Delhi, India.',
        city: 'New Delhi',
      },
    },
    {
      type: 'Feature',
      id: 'delhi_survey_zone_sample',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [77.215, 28.610],
            [77.225, 28.620],
            [77.240, 28.618],
            [77.235, 28.605],
            [77.215, 28.610],
          ],
        ],
      },
      properties: {
        _id: 'delhi_survey_zone_sample',
        name: 'Central Delhi Survey Zone',
        fill: '#3b82f6',
        description: 'Multi-vertex polygon showing spatial enclosure around India Gate.',
      },
    },
  ],
};

type WorkspaceTab = 'json' | 'table' | 'crs' | 'io' | 'geotools';

export default function App() {
  const [geojson, setGeojson] = useState<any>(INITIAL_GEOJSON);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('json');
  
  // Track clicking on map canvas to register geocoded physical coordinates & addresses
  const [clickedLocation, setClickedLocation] = useState<{ lat: number; lng: number; address?: string } | null>(null);
  
  // Mobile layout state to switch between viewing Map and Editor
  const [mobileMode, setMobileMode] = useState<'map' | 'editor'>('map');

  // Unified callback for geojson updates across map, table, and tabs
  const handleGeoJSONChange = (newGeoJSON: any) => {
    setGeojson(newGeoJSON);
  };

  const handleSelectFeature = (id: string | null) => {
    setSelectedFeatureId(id);
    // If we clicked a feature, let's automatically switch to properties view so they can see/edit
    if (id) {
      setActiveTab('table');
    }
  };

  // Helper to count total features loaded
  const featureCount = geojson?.features?.length || 0;

  return (
    <div className="w-full h-screen flex flex-col bg-slate-950 text-slate-200 relative overflow-hidden" id="geojson-io-app">
      {/* Mesh Gradient Map Background Simulation underneath */}
      <div className="absolute inset-0 pointer-events-none opacity-30 z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full bg-blue-600 blur-[130px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-700 blur-[130px]" />
        <div className="absolute top-[20%] right-[10%] w-[35%] h-[45%] rounded-full bg-teal-500/25 blur-[120px]" />
        <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
      </div>

      {/* Premium Top Navigation Control Header with Sleek Modern Aesthetic */}
      <header className="relative h-16 backdrop-blur-md bg-slate-900/75 border-b border-white/5 text-white flex items-center justify-between px-6 shadow-2xl shrink-0 z-20" id="app-nav-header">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-950/60 border border-white/10 rounded-xl text-indigo-400 shadow-inner">
            <Globe className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-100 flex items-center gap-2 font-sans">
              <span>GeoJSON</span>
              <span className="font-light text-slate-400">Studio</span>
              <span className="hidden sm:inline-block text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-sans tracking-widest font-bold uppercase px-2.5 py-0.5 rounded-md">
                PRO
              </span>
            </h1>
            <p className="text-[10px] text-slate-400 font-medium tracking-wide">Interactive coordinate transformation, address geocoding & compact polyline serialization</p>
          </div>
        </div>

        {/* Global Summary stats badge */}
        <div className="hidden md:flex items-center gap-3 text-xs font-sans text-slate-300" id="header-stats-panel">
          <div className="flex items-center gap-2 bg-slate-950/40 px-3.5 py-1.5 rounded-xl border border-white/5 shadow-inner">
            <Map className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-[11px] text-slate-400">Features: <strong className="text-white font-semibold font-mono">{featureCount}</strong></span>
          </div>
          {selectedFeatureId && (
            <div className="flex items-center gap-2 bg-indigo-500/10 px-3.5 py-1.5 rounded-xl border border-indigo-500/15 animate-fade-in shadow-sm">
              <MapPin className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span className="text-[11px] text-slate-300 font-sans">Active Pin: <strong className="text-white font-mono">{selectedFeatureId.substring(0, 8)}</strong></span>
            </div>
          )}
        </div>
      </header>

      {/* Main Dual-Pane layout */}
      <main className="flex-1 flex overflow-hidden relative z-10" id="main-editor-stage">
        {/* Left Side: Map panel wrapper */}
        <section
          className={`flex-1 h-full relative border-r border-white/5 transition-all duration-300 ${
            mobileMode === 'map' ? 'block' : 'hidden md:block'
          }`}
          id="map-canvas-column"
        >
          <MapContainer
            geojson={geojson}
            onGeoJSONChange={handleGeoJSONChange}
            selectedFeatureId={selectedFeatureId}
            onSelectFeature={handleSelectFeature}
            onMapClick={(loc) => {
              setClickedLocation(loc);
              // Auto focus the GeoTools tab so they instantly witness reverse-geocoded coordinates and details!
              setActiveTab('geotools');
            }}
          />
        </section>

        {/* Right Side: Interactive Editor Hub Workspace with transparent glass background */}
        <section
          className={`w-full md:w-[480px] lg:w-[500px] h-full flex flex-col backdrop-blur-2xl bg-slate-900/45 border-l border-white/10 shrink-0 transition-all duration-300 z-10 ${
            mobileMode === 'editor' ? 'block' : 'hidden md:flex'
          }`}
          id="workspace-editor-column"
        >
          {/* Tab Hub Selectors */}
          <div className="h-12 bg-white/5 border-b border-white/10 flex items-center justify-between px-3 shrink-0 select-none backdrop-blur-md" id="workspace-tabs-strip">
            <div className="flex gap-1 w-full">
              <button
                onClick={() => setActiveTab('json')}
                className={`flex-1 flex items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'json'
                    ? 'bg-white/10 text-white shadow-inner border border-white/10'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
                id="tab-btn-json"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>Source</span>
              </button>

              <button
                onClick={() => setActiveTab('table')}
                className={`flex-1 flex items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'table'
                    ? 'bg-white/10 text-white shadow-inner border border-white/10'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
                id="tab-btn-table"
              >
                <TableProperties className="w-3.5 h-3.5 text-teal-400" />
                <span>Properties</span>
              </button>

              <button
                onClick={() => setActiveTab('crs')}
                className={`flex-1 flex items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'crs'
                    ? 'bg-white/10 text-white shadow-inner border border-white/10'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
                id="tab-btn-crs"
              >
                <Compass className="w-3.5 h-3.5 text-purple-400" />
                <span>CRS</span>
              </button>

              <button
                onClick={() => setActiveTab('io')}
                className={`flex-1 flex items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'io'
                    ? 'bg-white/10 text-white shadow-inner border border-white/10'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
                id="tab-btn-io"
              >
                <UploadCloud className="w-3.5 h-3.5 text-orange-400" />
                <span>I/O</span>
              </button>

              <button
                onClick={() => setActiveTab('geotools')}
                className={`flex-1 flex items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'geotools'
                    ? 'bg-white/10 text-white shadow-inner border border-white/10'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
                id="tab-btn-geotools"
              >
                <MapPin className="w-3.5 h-3.5 text-rose-450 text-rose-400 animate-pulse" />
                <span>GeoTools</span>
              </button>
            </div>
          </div>

          {/* Active Panel Viewport router */}
          <div className="flex-1 min-h-0 bg-transparent flex flex-col" id="active-tab-viewport">
            {activeTab === 'json' && (
              <JSONEditor geojson={geojson} onGeoJSONChange={handleGeoJSONChange} />
            )}
            {activeTab === 'table' && (
              <TableEditor
                geojson={geojson}
                onGeoJSONChange={handleGeoJSONChange}
                selectedFeatureId={selectedFeatureId}
                onSelectFeature={handleSelectFeature}
              />
            )}
            {activeTab === 'crs' && (
              <CRSTransform
                geojson={geojson}
                onGeoJSONChange={handleGeoJSONChange}
                selectedFeatureId={selectedFeatureId}
              />
            )}
            {activeTab === 'io' && (
              <ImportExport geojson={geojson} onGeoJSONChange={handleGeoJSONChange} />
            )}
            {activeTab === 'geotools' && (
              <GeoTools
                geojson={geojson}
                onGeoJSONChange={handleGeoJSONChange}
                selectedFeatureId={selectedFeatureId}
                onSelectFeature={handleSelectFeature}
                clickedLocation={clickedLocation}
              />
            )}
          </div>
        </section>
      </main>

      {/* Floating mobile footer to switch views */}
      <footer className="md:hidden h-12 bg-slate-900/90 backdrop-blur-xl text-white flex shrink-0 items-center justify-around text-xs border-t border-white/10 select-none z-50" id="mobile-viewport-controls">
        <button
          onClick={() => setMobileMode('map')}
          className={`flex-1 h-full py-1 text-center font-bold flex flex-col items-center justify-center gap-0.5 ${
            mobileMode === 'map' ? 'bg-white/10 text-white' : 'text-slate-400'
          }`}
          id="mobile-nav-map"
        >
          <Map className="w-4.5 h-4.5 text-indigo-400" />
          <span>Interactive Map</span>
        </button>
        <button
          onClick={() => setMobileMode('editor')}
          className={`flex-1 h-full py-1 text-center font-bold flex flex-col items-center justify-center gap-0.5 ${
            mobileMode === 'editor' ? 'bg-white/10 text-white' : 'text-slate-400'
          }`}
          id="mobile-nav-editor"
        >
          <Code2 className="w-4.5 h-4.5 text-teal-400" />
          <span>Editor & Projections</span>
        </button>
      </footer>
    </div>
  );
}
