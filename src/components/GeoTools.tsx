/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, FormEvent } from 'react';
import {
  Search,
  MapPin,
  Clipboard,
  Check,
  Code,
  Map,
  Compass,
  ArrowRight,
  Info,
  Layers,
  Sparkles,
  Loader2,
  Trash2,
  Plus
} from 'lucide-react';
import { encodePolyline, decodePolyline } from '../polyline';

interface GeoToolsProps {
  geojson: any;
  onGeoJSONChange: (newGeoJSON: any) => void;
  selectedFeatureId: string | null;
  onSelectFeature: (featureId: string | null) => void;
  clickedLocation: { lat: number; lng: number; address?: string } | null;
}

export default function GeoTools({
  geojson,
  onGeoJSONChange,
  selectedFeatureId,
  onSelectFeature,
  clickedLocation,
}: GeoToolsProps) {
  // Geo sub-tabs
  const [subTab, setSubTab] = useState<'geocoder' | 'polyline'>('geocoder');

  // Address lookup state
  const [addressQuery, setAddressQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Polyline encode state
  const [selectedFeatureForEncode, setSelectedFeatureForEncode] = useState<string>('');
  const [encodedOutput, setEncodedOutput] = useState<string>('');
  const [copiedEncode, setCopiedEncode] = useState(false);

  // Polyline decode state
  const [polylineInput, setPolylineInput] = useState<string>('');
  const [decodedCoords, setDecodedCoords] = useState<number[][]>([]);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [copiedDecode, setCopiedDecode] = useState(false);

  // Filter geojson features to lines or polygons that can be converted to polylines
  const featuresList = geojson?.features || [];
  const lineAndPolygonFeatures = featuresList.filter((f: any) => {
    const type = f.geometry?.type;
    return type === 'LineString' || type === 'Polygon' || type === 'MultiLineString';
  });

  // Track geocoding search
  const handleAddressSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!addressQuery.trim()) return;

    setIsSearching(true);
    setSearchError(null);
    setSearchResults([]);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(addressQuery)}&format=json&limit=5&addressdetails=1`,
        {
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'GeoJSON-Pro-Editor/1.0 (editor-app@example.com)',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Geocoding server returned an error error.');
      }

      const data = await response.json();
      setSearchResults(data);
      if (data.length === 0) {
        setSearchError('No matching addresses found.');
      }
    } catch (err: any) {
      console.error('Geocoding error:', err);
      setSearchError(err.message || 'Error occurred while searching address.');
    } finally {
      setIsSearching(false);
    }
  };

  // Locate result on map
  const handleLocateResult = (result: any) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    
    // Dispatch custom event to trigger Leaflet map pan/flyTo
    window.dispatchEvent(
      new CustomEvent('map-fly-to', {
        detail: { lat, lng: lon, zoom: 16 }
      })
    );
  };

  // Add geocoded result as a Point geometry to the map
  const handleAddResultAsPoint = (result: any) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    const label = result.display_name.split(',')[0] || 'Geocoded Location';

    const newFeatureId = 'geocode_point_' + Math.random().toString(36).substr(2, 9);
    const newFeature = {
      type: 'Feature',
      id: newFeatureId,
      geometry: {
        type: 'Point',
        coordinates: [lon, lat],
      },
      properties: {
        _id: newFeatureId,
        name: label,
        address: result.display_name,
        class: result.class || 'place',
        type: result.type || 'point',
      },
    };

    const newFeatures = [...(geojson?.features || []), newFeature];
    onGeoJSONChange({
      ...geojson,
      features: newFeatures,
    });
    
    onSelectFeature(newFeatureId);

    // Pan map to it
    window.dispatchEvent(
      new CustomEvent('map-fly-to', {
        detail: { lat, lng: lon, zoom: 15 }
      })
    );
  };

  // Manage encoding when user selects a feature
  useEffect(() => {
    if (!selectedFeatureForEncode) {
      setEncodedOutput('');
      return;
    }

    const feature = lineAndPolygonFeatures.find((f: any) => {
      const id = f.id || f.properties?._id;
      return id === selectedFeatureForEncode;
    });

    if (!feature || !feature.geometry?.coordinates) {
      setEncodedOutput('');
      return;
    }

    try {
      const coords = feature.geometry.coordinates;
      const type = feature.geometry.type;
      let pointsToEncode: number[][] = [];

      if (type === 'LineString') {
        pointsToEncode = coords;
      } else if (type === 'Polygon') {
        // Enforce using the exterior ring coordinates of Polygon
        pointsToEncode = coords[0] || [];
      } else if (type === 'MultiLineString') {
        // Fall back to first line segment coordinates
        pointsToEncode = coords[0] || [];
      }

      const encoded = encodePolyline(pointsToEncode);
      setEncodedOutput(encoded);
    } catch (err) {
      console.error('Polyline encode error:', err);
      setEncodedOutput('');
    }
  }, [selectedFeatureForEncode, geojson]);

  // Decode input polyline changes
  useEffect(() => {
    if (!polylineInput.trim()) {
      setDecodedCoords([]);
      setDecodeError(null);
      return;
    }

    try {
      const decoded = decodePolyline(polylineInput.trim());
      setDecodedCoords(decoded);
      setDecodeError(null);
    } catch (err: any) {
      setDecodedCoords([]);
      setDecodeError('Failed to decode string. Invalid polyline format.');
    }
  }, [polylineInput]);

  // Clear search query and results
  const clearSearch = () => {
    setAddressQuery('');
    setSearchResults([]);
    setSearchError(null);
  };

  // Import decoded polyline to the canvas map
  const handleImportDecodedLine = () => {
    if (decodedCoords.length === 0) return;

    const newFeatureId = 'polyline_decoded_' + Math.random().toString(36).substr(2, 9);
    const newFeature = {
      type: 'Feature',
      id: newFeatureId,
      geometry: {
        type: 'LineString',
        coordinates: decodedCoords, // lists [lng, lat] coords already
      },
      properties: {
        _id: newFeatureId,
        name: 'Imported Polyline',
        description: 'Decoded Google Polyline geometry segment details.',
        points: decodedCoords.length,
      },
    };

    const newFeatures = [...(geojson?.features || []), newFeature];
    onGeoJSONChange({
      ...geojson,
      features: newFeatures,
    });

    onSelectFeature(newFeatureId);

    // Zoom to fit newly imported decoded line coordinates
    if (decodedCoords.length > 0) {
      // Find mid point or general bounds
      const lats = decodedCoords.map(c => c[1]);
      const lngs = decodedCoords.map(c => c[0]);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);

      const centerLat = (minLat + maxLat) / 2;
      const centerLng = (minLng + maxLng) / 2;

      window.dispatchEvent(
        new CustomEvent('map-fly-to', {
          detail: { lat: centerLat, lng: centerLng, zoom: 14 }
        })
      );
    }
    
    // Clear input
    setPolylineInput('');
  };

  const copyToClipboard = (text: string, setCopied: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-transparent overflow-y-auto p-4 gap-4 select-none font-sans text-slate-200" id="geo-tools-root">
      
      {/* Sub tabs switches */}
      <div className="flex bg-slate-950/40 p-1.5 rounded-xl border border-white/5" id="geotools-subtabs-box">
        <button
          onClick={() => setSubTab('geocoder')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
            subTab === 'geocoder'
              ? 'bg-white/10 text-white shadow-inner border border-white/10'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
          }`}
          id="btn-subtab-geocoder"
        >
          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
          <span>Geocoding API</span>
        </button>
        <button
          onClick={() => setSubTab('polyline')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
            subTab === 'polyline'
              ? 'bg-white/10 text-white shadow-inner border border-white/10'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
          }`}
          id="btn-subtab-polyline"
        >
          <Code className="w-3.5 h-3.5 text-purple-400" />
          <span>Encoded Polyline</span>
        </button>
      </div>

      {subTab === 'geocoder' ? (
        <div className="flex flex-col gap-4" id="geocoding-interface-panel">
          
          {/* Main lookup Search bar */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3" id="geocoding-search-wrapper">
            <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase flex items-center gap-1.5">
              <Search className="w-4 h-4 text-indigo-400 animate-pulse" />
              ADDRESS SEARCH RESOLVER
            </h3>
            
            <form onSubmit={handleAddressSearch} className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Enter city, coordinates or landmark..."
                  value={addressQuery}
                  onChange={(e) => setAddressQuery(e.target.value)}
                  className="w-full bg-slate-950/60 hover:bg-slate-950 focus:bg-slate-950 text-xs pl-8 pr-3 py-2.5 border border-white/10 rounded-xl text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium placeholder-slate-500"
                  id="geocoding-address-input"
                />
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3.5" />
              </div>
              <button
                type="submit"
                disabled={isSearching}
                className="px-4 py-2.5 bg-gradient-to-tr from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white text-xs rounded-xl font-bold transition shadow-lg shadow-indigo-500/10 cursor-pointer disabled:opacity-55 flex items-center justify-center gap-1 shrink-0"
                id="geocoding-search-submit"
              >
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Search</span>}
              </button>
            </form>

            {searchResults.length > 0 && (
              <div className="mt-1.5 flex flex-col gap-2 max-h-[220px] overflow-y-auto" id="geocoding-results-list">
                <div className="flex justify-between items-center text-[10px] text-slate-400 px-1">
                  <span>Found {searchResults.length} coordinates matches</span>
                  <button onClick={clearSearch} className="text-rose-400 hover:underline">Clear</button>
                </div>
                <div className="divide-y divide-white/5 bg-slate-950/20 border border-white/5 rounded-xl divide-slate-800">
                  {searchResults.map((res, i) => (
                    <div key={i} className="p-2.5 flex flex-col gap-2 hover:bg-white/5 transition" id={`geocode-result-item-${i}`}>
                      <div>
                        <p className="text-xs font-semibold text-slate-100 leading-tight">{res.display_name.split(',')[0]}</p>
                        <p className="text-[10px] text-slate-400 leading-normal mt-0.5 truncate" title={res.display_name}>{res.display_name}</p>
                      </div>
                      
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 bg-slate-950/45 px-2 py-1.5 rounded-lg border border-white/5">
                        <span>Lat: {parseFloat(res.lat).toFixed(5)} | Lng: {parseFloat(res.lon).toFixed(5)}</span>
                        
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleLocateResult(res)}
                            className="text-indigo-400 hover:text-white transition font-sans font-bold flex items-center gap-0.5"
                            title="Fly map viewport to coordinates"
                          >
                            <Map className="w-3 h-3" />
                            <span>Locate</span>
                          </button>
                          <button
                            onClick={() => handleAddResultAsPoint(res)}
                            className="text-emerald-400 hover:text-white transition font-sans font-bold flex items-center gap-0.5 border-l border-white/10 pl-2"
                            title="Insert as Marker to active Map collection"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Shapes</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searchError && (
              <div className="text-[10.5px] bg-rose-500/10 border border-rose-500/25 p-2 rounded-xl text-rose-300 font-medium" id="geocoder-search-err">
                ⚠️ {searchError}
              </div>
            )}
          </div>

          {/* Reverse Geocoding Map Clicks Panel */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3" id="reverse-geocode-canvas">
            <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-emerald-400 animate-spin-slow" />
              REVERSE GEOLOCATION CAPTURE
            </h3>
            
            <p className="text-[10px] text-slate-400 leading-relaxed">
              Click anywhere directly on the interactive map canvas. The system automatically inspects physical geographic addresses for the coordinates under your cursor.
            </p>

            {clickedLocation ? (
              <div className="bg-slate-950/30 border border-white/5 rounded-xl p-3 flex flex-col gap-2.5" id="reverse-geocode-result">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] bg-emerald-400/15 text-emerald-300 border border-emerald-400/20 px-2 py-0.5 rounded-full font-bold font-mono">
                    📍 CAPTURED VERTEX
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {clickedLocation.lat.toFixed(5)}°, {clickedLocation.lng.toFixed(5)}°
                  </span>
                </div>

                <div className="bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                  <p className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest mb-1 font-sans">Physical Real-World Address</p>
                  <p className="text-xs text-slate-200 leading-relaxed font-sans font-medium" id="captured-address-label">
                    {clickedLocation.address || 'Resolving reverse geocode details from GPS...'}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const res = {
                        lat: clickedLocation.lat,
                        lon: clickedLocation.lng,
                        display_name: clickedLocation.address || 'Map Clicked Coordinate'
                      };
                      handleAddResultAsPoint(res);
                    }}
                    disabled={!clickedLocation.address}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white text-[11px] rounded-lg transition font-bold cursor-pointer shadow-lg shadow-indigo-500/10"
                    id="btn-add-clicked-point"
                  >
                    <Plus className="w-3.5 h-3.5 text-indigo-200" />
                    <span>Import to Map</span>
                  </button>
                  <button
                    onClick={() => clickedLocation.address && copyToClipboard(clickedLocation.address, setCopiedDecode)}
                    disabled={!clickedLocation.address}
                    className="flex items-center justify-center gap-1 py-1.5 px-3 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-slate-300 hover:text-white text-[11px] rounded-lg transition font-bold border border-white/10 cursor-pointer"
                  >
                    {copiedDecode ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Clipboard className="w-3 h-3 text-indigo-400" />
                        <span>Copy Address</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center border border-dashed border-white/5 bg-slate-950/10 rounded-xl text-xs text-slate-500 italic flex flex-col items-center justify-center gap-2 font-medium" id="reverse-geocode-placeholder">
                <MapPin className="w-6 h-6 text-slate-700 animate-pulse" />
                <span>No map point coordinates caught yet. Use mouse or touch to register clicking on map layers!</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4" id="polyline-interface-panel">
          
          {/* Section 1: ENCODE */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3.5" id="polyline-encode-box">
            <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase flex items-center gap-1.5 pb-1 border-b border-white/5">
              <Code className="w-4 h-4 text-indigo-400" />
              COMPACT POLYLINES CONVERTER (ENCODE)
            </h3>

            <p className="text-[10px] text-slate-400 leading-relaxed">
              Google Encoded Polyline algorithm compresses arrays of numeric coordinates into easily shared string formats. Use this tool to serialize active lines or polygons drawing layouts.
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Select Visual Path Layer</label>
              <select
                value={selectedFeatureForEncode}
                onChange={(e) => setSelectedFeatureForEncode(e.target.value)}
                className="bg-slate-950/60 hover:bg-slate-950 text-xs text-slate-200 font-bold px-2.5 py-2.5 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 transition cursor-pointer"
                id="select-polyline-target"
              >
                <option value="" className="bg-slate-950 text-slate-450 italic">-- Choose Line/Polygon Feature --</option>
                {lineAndPolygonFeatures.map((f: any) => {
                  const id = f.id || f.properties?._id;
                  const name = f.properties?.name || `Unnamed Segment [${f.geometry.type}]`;
                  return (
                    <option key={id} value={id} className="bg-slate-950 text-slate-200">
                      {name} ({f.geometry.type})
                    </option>
                  );
                })}
              </select>
            </div>

            {encodedOutput && (
              <div className="flex flex-col gap-2.5" id="polyline-encoded-string-layer">
                <div className="flex flex-col gap-1 text-[10px] bg-slate-950/60 p-2.5 rounded-xl border border-white/5">
                  <span className="font-semibold text-indigo-300 font-mono">Encoded String Output:</span>
                  <div className="font-mono bg-slate-950/80 p-2 border border-white/5 rounded-lg text-slate-100 select-all break-all overflow-y-auto max-h-[80px]">
                    {encodedOutput}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => copyToClipboard(encodedOutput, setCopiedEncode)}
                  className="flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-bold rounded-xl bg-white/10 border border-white/10 text-slate-200 hover:bg-white/15 shadow-xl transition-all active:scale-95 cursor-pointer"
                  id="btn-copy-polyline"
                >
                  {copiedEncode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                      <span>Copied string to clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Copy Encoded Polyline String</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {lineAndPolygonFeatures.length === 0 && (
              <div className="text-[10px] text-slate-500 italic bg-white/5 p-2 rounded-lg border border-white/5" id="no-encode-targets">
                💡 Draw a Polyline or Polygon shape using drawing tools on the map to unlock encoded representations.
              </div>
            )}
          </div>

          {/* Section 2: DECODE */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl p-4 flex flex-col gap-3.5" id="polyline-decode-box">
            <h3 className="text-xs font-extrabold text-slate-100 tracking-wider uppercase flex items-center gap-1.5 pb-1 border-b border-white/5">
              <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
              DECODE POLYLINE STRINGS TO PATH FEATURES
            </h3>

            <p className="text-[10px] text-slate-400 leading-relaxed">
              Paste a compressed Google Encoded Polyline coordinates string here to instantiate it dynamically back into fully functional GeoJSON lines on the Leaflet map model.
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Polyline String Input</label>
              <textarea
                value={polylineInput}
                onChange={(e) => setPolylineInput(e.target.value)}
                placeholder="Paste encoded string (e.g. _p~iF~ps|U_ulLnnqC_mqNvxq)..."
                className="w-full bg-slate-950/60 focus:bg-slate-950 border border-white/10 rounded-xl p-2.5 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 h-20 resize-none placeholder-slate-600 leading-normal"
                id="polyline-decode-textarea"
                spellCheck="false"
              />
            </div>

            {decodedCoords.length > 0 && (
              <div className="flex flex-col gap-3" id="decoded-meta-preview">
                <div className="bg-slate-950/30 border border-white/5 rounded-xl p-3 flex flex-col gap-1.5 text-[10px] font-mono leading-relaxed" id="decoded-stats-badge">
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans font-bold">Successfully Decoded:</span>
                    <span className="text-emerald-400 font-semibold">Valid</span>
                  </div>
                  <div className="flex justify-between border-t border-white/5 pt-1.5">
                    <span className="text-slate-500 font-sans">Total Coordinate Vertices:</span>
                    <span className="text-white font-bold">{decodedCoords.length} Points</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-sans">Sample Starting Coordinate:</span>
                    <span className="text-indigo-300">
                      [{decodedCoords[0][0].toFixed(5)}, {decodedCoords[0][1].toFixed(5)}]
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleImportDecodedLine}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-bold rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer"
                  id="btn-import-decoded"
                >
                  <Plus className="w-3.5 h-3.5 text-indigo-300" />
                  <span>Import Decoded Path to Map</span>
                </button>
              </div>
            )}

            {decodeError && (
              <div className="text-[10.5px] bg-rose-500/10 border border-rose-500/25 p-2 rounded-xl text-rose-300 font-medium" id="polyline-decode-err">
                ⚠️ {decodeError}
              </div>
            )}
          </div>

        </div>
      )}

    </div>
  );
}
