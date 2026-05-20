/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';

// SVG Icons for clean rendering immune to Vite path issues
const markerSvgString = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#3B82F6" stroke="#1E40AF" stroke-width="1.5" style="width: 28px; height: 28px; filter: drop-shadow(0px 2px 4px rgba(0,0,0,0.3));">
  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
</svg>
`;

const selectedMarkerSvgString = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#EF4444" stroke="#991B1B" stroke-width="1.5" style="width: 32px; height: 32px; filter: drop-shadow(0px 3px 6px rgba(0,0,0,0.4));">
  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
</svg>
`;

interface MapContainerProps {
  geojson: any;
  onGeoJSONChange: (newGeoJSON: any) => void;
  selectedFeatureId: string | null;
  onSelectFeature: (featureId: string | null) => void;
  onMapClick?: (loc: { lat: number; lng: number; address?: string } | null) => void;
}

export default function MapContainer({
  geojson,
  onGeoJSONChange,
  selectedFeatureId,
  onSelectFeature,
  onMapClick,
}: MapContainerProps) {
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const featureGroupRef = useRef<L.FeatureGroup | null>(null);
  const isInternalUpdate = useRef<boolean>(false);
  const selectedFeatureIdRef = useRef<string | null>(null);

  // Keep references updated to avoid closures in event listeners
  selectedFeatureIdRef.current = selectedFeatureId;

  // Track map tiles source
  const [mapType, setMapType] = useState<'streets' | 'satellite' | 'dark'>('dark');
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Set up Map style trigger
  useEffect(() => {
    if (!mapRef.current) return;
    
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }

    let url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    let attribution = '&copy; OpenStreetMap contributors';

    if (mapType === 'satellite') {
      url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      attribution = 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community';
    } else if (mapType === 'dark') {
      url = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
      attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
    }

    tileLayerRef.current = L.tileLayer(url, { attribution }).addTo(mapRef.current);
  }, [mapType]);

  // Initial Map Setup
  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) return;

    // Create Leaflet Map centered around India as the default location
    const map = L.map(mapElementRef.current, {
      center: [20.5937, 78.9629],
      zoom: 5,
      zoomControl: false, // Customized position instead
    });

    mapRef.current = map;

    // Add controls to top-right corner
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Initialize custom icons
    const normalIcon = L.divIcon({
      html: markerSvgString,
      className: 'custom-marker-normal',
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -28],
    });

    // Layer Group to store visual layers
    const featureGroup = new L.FeatureGroup();
    featureGroup.addTo(map);
    featureGroupRef.current = featureGroup;

    // Configure Leaflet Geoman Controls for drawing/editing
    map.pm.addControls({
      position: 'topleft',
      drawMarker: true,
      drawCircleMarker: false,
      drawPolyline: true,
      drawRectangle: true,
      drawPolygon: true,
      drawCircle: false,
      editMode: true,
      dragMode: true,
      cutPolygon: false,
      removalMode: true,
    });

    // Custom Geoman Settings
    map.pm.setGlobalOptions({
      markerStyle: {
        icon: normalIcon,
      },
      templineStyle: {
        color: '#3B82F6',
      },
      hintlineStyle: {
        color: '#3B82F6',
        dashArray: [5, 5],
      },
      pathOptions: {
        color: '#2563EB',
        fillColor: '#60A5FA',
        fillOpacity: 0.35,
        weight: 3,
      },
    });

    // Helper function to sync geometry changes back to React State
    const syncMapToState = () => {
      if (isInternalUpdate.current) return;

      const updatedFeatures: any[] = [];
      featureGroup.eachLayer((layer: any) => {
        if (layer.pm && !layer.pm._helper) {
          try {
            const featureJson = layer.toGeoJSON();
            // Preserve properties & correct identifier
            featureJson.properties = layer.feature?.properties || {};
            // Set ID
            if (layer._fid) {
              featureJson.id = layer._fid;
              featureJson.properties._id = layer._fid;
            } else {
              const newId = layer.feature?.id || layer.feature?.properties?._id || String(layer._leaflet_id);
              featureJson.id = newId;
              featureJson.properties._id = newId;
              layer._fid = newId;
            }
            updatedFeatures.push(featureJson);
          } catch (err) {
            console.error('Error exporting layer to GeoJSON:', err);
          }
        }
      });

      isInternalUpdate.current = true;
      onGeoJSONChange({
        type: 'FeatureCollection',
        features: updatedFeatures,
      });
      // Allow react rendering to happen before unlocking
      setTimeout(() => {
        isInternalUpdate.current = false;
      }, 50);
    };

    // Listen to drawing / editing / removal events from Geoman
    map.on('pm:create', (e: any) => {
      const { layer } = e;
      const id = 'feature_' + Math.random().toString(36).substr(2, 9);
      layer._fid = id;
      
      // Setup initial empty properties
      layer.feature = layer.feature || { type: 'Feature', properties: {}, geometry: {} };
      layer.feature.properties = { _id: id };

      featureGroup.addLayer(layer);
      
      // Automatically select newly drawn feature
      bindLayerEvents(layer, id);
      onSelectFeature(id);
      syncMapToState();
    });

    map.on('pm:remove', (e: any) => {
      const { layer } = e;
      if (layer._fid === selectedFeatureIdRef.current) {
        onSelectFeature(null);
      }
      syncMapToState();
    });

    // Geoman Global Edit Hooks
    map.on('pm:globaleditmodetoggled', (e: any) => {
      if (!e.enabled) {
        syncMapToState();
      }
    });

    map.on('pm:globaldragmodetoggled', (e: any) => {
      if (!e.enabled) {
        syncMapToState();
      }
    });

    map.on('pm:globalremovalmodetoggled', (e: any) => {
      if (!e.enabled) {
        syncMapToState();
      }
    });

    // Listen to generic map clicks to support interactive reverse geocoding
    map.on('click', async (e: any) => {
      // Guard against clicking while in active drawing/drag/edit modes
      const isDrawing = (map.pm as any)?.Draw?.getActiveMode?.() || false;
      const isEditing = (map.pm as any)?.globalEditModeEnabled?.() || false;
      const isDragging = (map.pm as any)?.globalDragModeEnabled?.() || false;
      const isRemoving = (map.pm as any)?.globalRemovalModeEnabled?.() || false;

      if (isDrawing || isEditing || isDragging || isRemoving) {
        return;
      }

      const { lat, lng } = e.latlng;

      // Update parent state with clicked coordinates and clear ancient addresses
      if (onMapClick) {
        onMapClick({ lat, lng });
      }

      // Display real-time loading feedback in a custom popup
      const popup = L.popup()
        .setLatLng(e.latlng)
        .setContent(`
          <div style="font-family: system-ui, sans-serif; font-size: 11px; padding: 4px; color: #cbd5e1;">
            <span style="display: flex; align-items: center; gap: 6px;">
              <svg style="animation: spin 1s linear infinite; width: 12px; height: 12px; color: #6366f1;" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle style="opacity: 0.25;" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path style="opacity: 0.75;" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
              </svg>
              Resolving street address details...
            </span>
          </div>
        `)
        .openOn(map);

      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
          {
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'GeoJSON-Pro-Editor/1.0 (editor-app@example.com)',
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          const address = data.display_name || 'Physical location details';

          popup.setContent(`
            <div style="font-family: system-ui, sans-serif; font-size: 11px; padding: 4px; max-width: 180px; line-height: 1.4; color: #f1f5f9;">
              <strong style="color: #6366f1; display: block; margin-bottom: 2px;">📍 REGISTERED LOCATION</strong>
              <div style="font-weight: 500; margin-bottom: 4px;">${address}</div>
              <div style="font-size: 9px; color: #94a3b8; font-family: monospace;">
                Lat: ${lat.toFixed(5)} | Lng: ${lng.toFixed(5)}
              </div>
            </div>
          `);

          if (onMapClick) {
            onMapClick({ lat, lng, address });
          }
        } else {
          throw new Error('Reverse geocode bad response');
        }
      } catch (err) {
        console.error('Reverse geocoding error:', err);
        popup.setContent(`
          <div style="font-family: system-ui, sans-serif; font-size: 11px; padding: 4px; color: #f1f5f9; line-height: 1.4;">
            <strong style="color: #ef4444; display: block; margin-bottom: 2px;">⚠️ ADDRESS RESOLVER</strong>
            Failed to parse real-time GPS street details for coordinates boundary.<br/>
            <span style="font-size: 9px; color: #94a3b8; font-family: monospace;">Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}</span>
          </div>
        `);
      }
    });

    // Custom window listener to handle programmatically flying the map view
    const handleFlyTo = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (map && customEvent.detail) {
        const { lat, lng, zoom = 16 } = customEvent.detail;
        map.setView([lat, lng], zoom);
      }
    };

    window.addEventListener('map-fly-to', handleFlyTo);

    // Handle initial geojson sync (if any is already loaded on mount)
    if (geojson && geojson.features && geojson.features.length > 0) {
      loadGeoJsonLayers(geojson);
    } else {
      // Zoom to current coordinates default (India)
      map.setView([20.5937, 78.9629], 5);
    }

    return () => {
      window.removeEventListener('map-fly-to', handleFlyTo);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Helper to attach event listeners to map layers
  const bindLayerEvents = (layer: any, id: string) => {
    layer.on('click', (e: any) => {
      // Prevent leaflet map click propagation
      L.DomEvent.stopPropagation(e);
      onSelectFeature(id);
    });

    layer.on('pm:edit', () => {
      const syncMapToState = () => {
        if (!featureGroupRef.current || isInternalUpdate.current) return;
        const updatedFeatures: any[] = [];
        featureGroupRef.current.eachLayer((lay: any) => {
          if (lay.pm && !lay.pm._helper) {
            const f = lay.toGeoJSON();
            f.properties = lay.feature?.properties || {};
            f.id = lay._fid;
            f.properties._id = lay._fid;
            updatedFeatures.push(f);
          }
        });
        isInternalUpdate.current = true;
        onGeoJSONChange({ type: 'FeatureCollection', features: updatedFeatures });
        setTimeout(() => { isInternalUpdate.current = false; }, 50);
      };
      syncMapToState();
    });

    layer.on('pm:dragend', () => {
      const syncMapToState = () => {
        if (!featureGroupRef.current || isInternalUpdate.current) return;
        const updatedFeatures: any[] = [];
        featureGroupRef.current.eachLayer((lay: any) => {
          if (lay.pm && !lay.pm._helper) {
            const f = lay.toGeoJSON();
            f.properties = lay.feature?.properties || {};
            f.id = lay._fid;
            f.properties._id = lay._fid;
            updatedFeatures.push(f);
          }
        });
        isInternalUpdate.current = true;
        onGeoJSONChange({ type: 'FeatureCollection', features: updatedFeatures });
        setTimeout(() => { isInternalUpdate.current = false; }, 50);
      };
      syncMapToState();
    });
  };

  // Helper function to build geometries on map based on imported/passed GeoJSON state
  const loadGeoJsonLayers = (data: any) => {
    if (!mapRef.current || !featureGroupRef.current) return;

    // Clear existing drawn features
    featureGroupRef.current.clearLayers();

    if (!data || !Array.isArray(data.features)) return;

    const bounds = L.latLngBounds([]);

    data.features.forEach((feature: any) => {
      if (!feature || !feature.geometry) return;

      const resolvedId = feature.id || feature.properties?._id || 'feature_' + Math.random().toString(36).substr(2, 9);
      
      // Use Leaflet standard geoJSON parsing but capture layer to control editing & styling
      L.geoJSON(feature, {
        pointToLayer: (geoJsonPoint, latlng) => {
          return L.marker(latlng, {
            icon: L.divIcon({
              html: selectedFeatureId === resolvedId ? selectedMarkerSvgString : markerSvgString,
              className: 'custom-marker',
              iconSize: selectedFeatureId === resolvedId ? [32, 32] : [28, 28],
              iconAnchor: selectedFeatureId === resolvedId ? [16, 32] : [14, 28],
            }),
          });
        },
        style: () => {
          const isSelected = selectedFeatureId === resolvedId;
          return {
            color: isSelected ? '#EF4444' : '#2563EB',
            weight: isSelected ? 4 : 2.5,
            fillColor: isSelected ? '#F87171' : '#60A5FA',
            fillOpacity: isSelected ? 0.5 : 0.25,
          };
        },
        onEachFeature: (f, layer: any) => {
          layer._fid = resolvedId;
          layer.feature = feature;
          
          if (featureGroupRef.current) {
            featureGroupRef.current.addLayer(layer);
            
            // Collect bounding boxes
            if (typeof layer.getBounds === 'function') {
              bounds.extend(layer.getBounds());
            } else if (typeof layer.getLatLng === 'function') {
              bounds.extend(layer.getLatLng());
            }
          }

          bindLayerEvents(layer, resolvedId);
        }
      });
    });

    // Fit map bounds to loaded layers if bounds are valid and not empty
    if (bounds.isValid() && data.features.length > 0) {
      mapRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    }
  };

  // Sync state changes coming from parents (the editor) to the map layer visuals
  useEffect(() => {
    if (isInternalUpdate.current) return;
    loadGeoJsonLayers(geojson);
  }, [geojson]);

  // Handle selected layer highlighting
  useEffect(() => {
    if (!featureGroupRef.current) return;

    featureGroupRef.current.eachLayer((layer: any) => {
      const layerId = layer._fid;
      const isSelected = selectedFeatureId === layerId;

      if (layer instanceof L.Marker) {
        layer.setIcon(
          L.divIcon({
            html: isSelected ? selectedMarkerSvgString : markerSvgString,
            className: 'custom-marker',
            iconSize: isSelected ? [32, 32] : [28, 28],
            iconAnchor: isSelected ? [16, 32] : [14, 28],
          })
        );
      } else if (layer instanceof L.Path) {
        layer.setStyle({
          color: isSelected ? '#EF4444' : '#2563EB',
          weight: isSelected ? 4 : 2.5,
          fillColor: isSelected ? '#F87171' : '#60A5FA',
          fillOpacity: isSelected ? 0.5 : 0.25,
        });
      }
    });
  }, [selectedFeatureId]);

  return (
    <div className="relative w-full h-full flex flex-col" id="map-section-wrapper">
      {/* Map Baselayer selection controls overlay */}
      <div className="absolute top-4 right-16 z-1000 flex items-center bg-slate-950/60 backdrop-blur-xl border border-white/10 rounded-xl p-1 font-sans text-xs select-none shadow-2xl">
        <button
          onClick={() => setMapType('streets')}
          className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
            mapType === 'streets'
              ? 'bg-white/15 text-white shadow-inner border border-white/10'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
          id="btn-streets-layer"
        >
          Streets
        </button>
        <button
          onClick={() => setMapType('satellite')}
          className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
            mapType === 'satellite'
              ? 'bg-white/15 text-white shadow-inner border border-white/10'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
          id="btn-satellite-layer"
        >
          Satellite
        </button>
        <button
          onClick={() => setMapType('dark')}
          className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
            mapType === 'dark'
              ? 'bg-white/15 text-white shadow-inner border border-white/10'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
          id="btn-dark-layer"
        >
          Dark
        </button>
      </div>

      {/* Map Draw State Indicators in footer */}
      <div className="absolute bottom-4 left-4 z-1000 pointer-events-none bg-slate-950/75 text-[10px] sm:text-xs text-slate-200 py-1.5 px-3 rounded-xl flex items-center gap-2.5 backdrop-blur-xl border border-white/10 shadow-2xl font-mono">
        <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
        <span>Layers: <strong className="text-white font-semibold">{geojson?.features?.length || 0}</strong></span>
        {selectedFeatureId && (
          <span className="text-indigo-400 font-bold border-l border-white/10 pl-2">
            Selected Shape: {selectedFeatureId.substring(0, 11)}
          </span>
        )}
      </div>

      {/* Actual Map Target */}
      <div ref={mapElementRef} className="w-full h-full bg-slate-950 outline-none" id="leaflet-map-element" />
    </div>
  );
}
