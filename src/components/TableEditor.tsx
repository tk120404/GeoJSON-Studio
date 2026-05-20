/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Plus, Trash, Settings, FileSpreadsheet, MapIcon, Circle, HelpCircle, Layers3 } from 'lucide-react';

interface TableEditorProps {
  geojson: any;
  onGeoJSONChange: (newGeoJSON: any) => void;
  selectedFeatureId: string | null;
  onSelectFeature: (featureId: string | null) => void;
}

export default function TableEditor({
  geojson,
  onGeoJSONChange,
  selectedFeatureId,
  onSelectFeature,
}: TableEditorProps) {
  const [newPropKey, setNewPropKey] = useState<string>('');
  const [newPropValue, setNewPropValue] = useState<string>('');

  const features = geojson?.features || [];
  const selectedFeature = features.find((f: any) => f.id === selectedFeatureId);

  // Helper to handle updating properties of a specific feature
  const updateFeatureProperties = (updatedProps: Record<string, any>) => {
    if (!selectedFeatureId) return;

    const clonedFeatures = features.map((f: any) => {
      if (f.id === selectedFeatureId) {
        return {
          ...f,
          properties: {
            ...updatedProps,
            _id: selectedFeatureId, // Ensure internal ID is retained
          },
        };
      }
      return f;
    });

    onGeoJSONChange({
      ...geojson,
      features: clonedFeatures,
    });
  };

  // Delete a property key
  const handleDeleteKey = (keyToDelete: string) => {
    if (!selectedFeature) return;
    const { [keyToDelete]: _, ...rest } = selectedFeature.properties;
    updateFeatureProperties(rest);
  };

  // Update value of a key
  const handleUpdateValue = (key: string, value: string) => {
    if (!selectedFeature) return;
    const currentProps = { ...selectedFeature.properties };
    currentProps[key] = value;
    updateFeatureProperties(currentProps);
  };

  // Add field / attribute
  const handleAddNewProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeature || !newPropKey.trim()) return;

    const currentProps = { ...selectedFeature.properties };
    currentProps[newPropKey.trim()] = newPropValue;
    
    updateFeatureProperties(currentProps);
    setNewPropKey('');
    setNewPropValue('');
  };

  // Delete a feature entirely from map
  const handleDeleteFeature = (featureId: string) => {
    const updated = features.filter((f: any) => f.id !== featureId);
    onGeoJSONChange({
      ...geojson,
      features: updated,
    });
    if (selectedFeatureId === featureId) {
      onSelectFeature(null);
    }
  };

  // Geometry indicators
  const getGeometryIcon = (geomType: string) => {
    switch (geomType) {
      case 'Point':
        return <Circle className="w-3.5 h-3.5 text-blue-500 fill-blue-500/20" />;
      case 'LineString':
      case 'MultiLineString':
        return <span className="font-sans font-black text-emerald-500 text-xs">╱</span>;
      case 'Polygon':
      case 'MultiPolygon':
      case 'Rectangle':
        return <Layers3 className="w-3.5 h-3.5 text-purple-500 fill-purple-500/20" />;
      default:
        return <MapIcon className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-transparent border-l border-white/10" id="table-editor-root">
      {/* Sidebar List of active coordinates features */}
      <div className="h-2/5 border-b border-white/10 overflow-y-auto bg-transparent flex flex-col" id="feature-list-panel">
        <div className="px-4 py-3 bg-white/5 border-b border-white/10 flex items-center justify-between sticky top-0 z-10 backdrop-blur-md">
          <span className="text-xs font-bold text-slate-200 tracking-wider font-sans uppercase flex items-center gap-1.5" id="lbl-shape-list">
            <Layers3 className="w-4 h-4 text-indigo-400" />
            Active Map Shapes ({features.length})
          </span>
        </div>

        {features.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs flex-1 flex flex-col items-center justify-center gap-2">
            <MapIcon className="w-8 h-8 text-slate-600 stroke-[1.5]" />
            <p className="font-sans font-semibold text-slate-300">No shapes drawn yet.</p>
            <p className="font-mono text-[10px] text-slate-500">Use drawing tools on the map top-left to create features.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5 flex-1 bg-slate-950/15" id="shape-list-items-box">
            {features.map((f: any, index: number) => {
              const fId = f.id || f.properties?._id;
              const isSelected = selectedFeatureId === fId;
              const name = f.properties?.name || f.properties?.title || `Shape #${index + 1}`;
              
              return (
                <div
                  key={fId || index}
                  onClick={() => onSelectFeature(fId)}
                  className={`flex items-center justify-between p-3 cursor-pointer transition select-none ${
                    isSelected ? 'bg-white/10 border-l-4 border-indigo-500' : 'hover:bg-white/5'
                  }`}
                  id={`shape-list-row-${index}`}
                >
                  <div className="flex items-center gap-2.5 min-w-[70%]">
                    {getGeometryIcon(f.geometry?.type)}
                    <div className="truncate">
                      <p className="text-xs font-semibold text-slate-200 font-sans truncate">{name}</p>
                      <p className="text-[10px] text-slate-500 font-mono tracking-tight uppercase">
                        {f.geometry?.type || 'No Geometry'}
                        {f.geometry?.coordinates ? ` • Coords: ${JSON.stringify(f.geometry.coordinates).substring(0, 16)}...` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFeature(fId);
                    }}
                    className="p-1 px-1.5 text-slate-400 hover:text-rose-400 rounded transition hover:bg-rose-500/10"
                    title="Delete Shape"
                    id={`btn-delete-shape-${index}`}
                  >
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Feature Properties Metadata Grid */}
      <div className="flex-1 flex flex-col min-h-0 bg-transparent" id="properties-editor-container">
        <div className="px-4 py-3 bg-white/5 border-b border-white/10 flex items-center justify-between backdrop-blur-sm">
          <span className="text-xs font-bold text-slate-200 font-sans tracking-wide flex items-center gap-1.5" id="lbl-properties-inspector">
            <FileSpreadsheet className="w-4 h-4 text-teal-400" />
            PROPERTIES INSPECTOR
          </span>
          {selectedFeature && (
            <span className="text-[9px] bg-teal-400/15 border border-teal-400/20 text-teal-300 px-2.5 py-0.5 rounded-full font-mono font-bold tracking-wide">
              {selectedFeature.geometry?.type} Selected
            </span>
          )}
        </div>

        {!selectedFeature ? (
          <div className="p-8 text-center text-slate-400 text-xs flex-1 flex flex-col items-center justify-center gap-2 bg-slate-950/15">
            <HelpCircle className="w-8 h-8 text-slate-600 stroke-[1.5]" />
            <p className="font-sans font-semibold text-slate-300">No Shape Selected</p>
            <p className="font-mono text-[10px] text-slate-500 max-w-xs leading-normal">
              Click any shape on the map, or select from the list above to view or modify its metadata properties.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col bg-transparent overflow-hidden p-4 gap-4" id="properties-editor-active">
            {/* Properties List */}
            <div className="flex-1 overflow-y-auto border border-white/10 rounded-xl divide-y divide-white/5 min-h-[140px] bg-slate-950/20" id="selected-properties-table-rows">
              {Object.keys(selectedFeature.properties || {}).filter(k => k !== '_id').length === 0 ? (
                <div className="p-6 text-center text-slate-400 font-sans text-xs flex flex-col justify-center items-center h-full">
                  <span className="italic block mb-1 text-slate-300 font-medium">No custom properties on this shape.</span>
                  <span className="text-[10px] text-slate-500">Add a name, description, stroke, or fill below!</span>
                </div>
              ) : (
                Object.entries(selectedFeature.properties || {})
                  .filter(([key]) => key !== '_id')
                  .map(([key, val]) => (
                    <div key={key} className="flex items-center gap-2 p-2.5 hover:bg-white/5 group transition">
                      {/* Property Key field */}
                      <span className="w-1/3 text-xs font-mono font-bold text-slate-300 truncate mr-2" title={key}>
                        {key}
                      </span>
                      {/* Property Value input */}
                      <input
                        type="text"
                        value={typeof val === 'object' ? JSON.stringify(val) : String(val)}
                        onChange={(e) => handleUpdateValue(key, e.target.value)}
                        className="flex-1 bg-white/5 hover:bg-white/10 focus:bg-slate-950/70 text-xs px-2.5 py-1.5 border border-white/10 rounded-lg text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        title="Click to edit property value"
                        id={`input-prop-${key}`}
                      />
                      {/* Delete key */}
                      <button
                        onClick={() => handleDeleteKey(key)}
                        className="p-1 px-1.5 text-slate-400 hover:text-rose-400 rounded transition hover:bg-rose-500/10"
                        title={`Remove ${key} attribute`}
                        id={`delete-attribute-${key}`}
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
              )}
            </div>

            {/* Form to add a new key value pair */}
            <form onSubmit={handleAddNewProperty} className="bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-2" id="add-attribute-form">
              <span className="text-[10px] font-extrabold text-slate-300 font-sans uppercase tracking-wider mb-1">
                Add Custom Shape Field
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Key (e.g. title, fill)"
                  value={newPropKey}
                  onChange={(e) => setNewPropKey(e.target.value)}
                  className="w-1/2 bg-slate-950/45 focus:bg-slate-950 text-xs px-2.5 py-1.5 border border-white/10 rounded-lg text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  required
                  id="new-property-key-input"
                />
                <input
                  type="text"
                  placeholder="Value"
                  value={newPropValue}
                  onChange={(e) => setNewPropValue(e.target.value)}
                  className="w-1/2 bg-slate-950/45 focus:bg-slate-950 text-xs px-2.5 py-1.5 border border-white/10 rounded-lg text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  id="new-property-value-input"
                />
              </div>
              <button
                type="submit"
                className="flex items-center justify-center gap-1.5 py-2 px-3 bg-gradient-to-tr from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white text-xs rounded-lg transition font-bold shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20 group"
                id="btn-submit-property"
              >
                <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform text-indigo-200" />
                Add Field
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
