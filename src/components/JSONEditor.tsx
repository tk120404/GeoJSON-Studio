/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { RefreshCw, AlertTriangle, FileCheck2, Info } from 'lucide-react';
import { GeoJSONValidationResult } from '../types';

interface JSONEditorProps {
  geojson: any;
  onGeoJSONChange: (newGeoJSON: any) => void;
}

export default function JSONEditor({ geojson, onGeoJSONChange }: JSONEditorProps) {
  const [text, setText] = useState<string>('');
  const [validation, setValidation] = useState<GeoJSONValidationResult>({ isValid: true });
  const [isModified, setIsModified] = useState<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync state from parent to the editor text
  useEffect(() => {
    try {
      const formatted = JSON.stringify(geojson, null, 2);
      // Only reset the textarea if it doesn't match current parsed value,
      // this avoids resetting user cursor position as they are typing!
      const currentParsed = text ? JSON.parse(text) : null;
      if (JSON.stringify(currentParsed) !== JSON.stringify(geojson)) {
        setText(formatted);
        setValidation({ isValid: true });
        setIsModified(false);
      }
    } catch {
      // In case user holds invalid JSON in buffer, don't overwrite it immediately
      setText(JSON.stringify(geojson, null, 2));
    }
  }, [geojson]);

  // Robust client-side validation logic
  const validateGeoJSON = (rawText: string): GeoJSONValidationResult => {
    if (!rawText.trim()) {
      return { isValid: false, error: 'Input is empty' };
    }
    try {
      const parsed = JSON.parse(rawText);
      
      if (typeof parsed !== 'object' || parsed === null) {
        return { isValid: false, error: 'JSON must be a valid active object' };
      }

      if (!parsed.type) {
        return { isValid: false, error: 'Missing top-level "type" attribute.' };
      }

      const validTypes = ['FeatureCollection', 'Feature', 'Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon', 'GeometryCollection'];
      if (!validTypes.includes(parsed.type)) {
        return { 
          isValid: false, 
          error: `Invalid GeoJSON type "${parsed.type}". Must be one of: ${validTypes.join(', ')}` 
        };
      }

      if (parsed.type === 'FeatureCollection') {
        if (!parsed.features) {
          return { isValid: false, error: 'FeatureCollection type must contain a "features" array.' };
        }
        if (!Array.isArray(parsed.features)) {
          return { isValid: false, error: '"features" must be a valid JSON array.' };
        }

        // Feature checklist checking
        for (let i = 0; i < parsed.features.length; i++) {
          const f = parsed.features[i];
          if (!f || typeof f !== 'object') {
            return { isValid: false, error: `Feature at index ${i} is not a valid object.` };
          }
          if (f.type !== 'Feature') {
            return { isValid: false, error: `Feature at index ${i} has an invalid type "${f.type}". Must be "Feature".` };
          }
          if (f.geometry === undefined) {
            return { isValid: false, error: `Feature at index ${i} is missing its "geometry" field.` };
          }
        }
      }

      return { isValid: true };
    } catch (e: any) {
      return { isValid: false, error: `JSON Parse Error: ${e.message}` };
    }
  };

  // Change handler
  const handleTextChange = (newVal: string) => {
    setText(newVal);
    setIsModified(true);
    const result = validateGeoJSON(newVal);
    setValidation(result);

    if (result.isValid) {
      try {
        const parsed = JSON.parse(newVal);
        onGeoJSONChange(parsed);
      } catch {
        // Safe check
      }
    }
  };

  // Quick helper to format / lint JSON
  const handleFormat = () => {
    try {
      const parsed = JSON.parse(text);
      const formatted = JSON.stringify(parsed, null, 2);
      setText(formatted);
      setValidation({ isValid: true });
      setIsModified(false);
    } catch (e: any) {
      setValidation({ isValid: false, error: `Cannot format, invalid JSON: ${e.message}` });
    }
  };

  return (
    <div className="flex flex-col h-full bg-transparent font-mono text-slate-300 select-none" id="json-editor-container">
      {/* Action panel header */}
      <div className="flex items-center justify-between px-4 py-2 bg-white/5 backdrop-blur-md border-b border-white/10">
        <span className="text-xs font-bold font-sans text-slate-300 flex items-center gap-1.5" id="editor-pane-label">
          <FileCheck2 className="w-4 h-4 text-emerald-400" />
          GEOJSON SOURCE
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleFormat}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white/10 hover:bg-white/15 text-slate-200 rounded-lg transition-all border border-white/10 font-bold"
            title="Auto-Format GeoJSON"
            id="btn-format-geojson"
          >
            <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin-slow" />
            <span className="font-sans">Format</span>
          </button>
        </div>
      </div>

      {/* Editor Main Text Area */}
      <div className="flex-1 relative flex bg-slate-950/20">
        {/* Line Numbers Decorator */}
        <div className="w-10 bg-white/5 border-r border-white/5 text-slate-600 text-[10px] text-right pr-2 py-4 select-none leading-relaxed hidden sm:block font-mono">
          {Array.from({ length: Math.min(250, text.split('\n').length + 5) }).map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          className="flex-1 w-full h-full bg-transparent px-3 py-4 text-slate-100 text-[13px] leading-relaxed resize-none focus:outline-none font-mono selection:bg-indigo-600/50 selection:text-white"
          placeholder="Paste or write your GeoJSON coordinates here..."
          spellCheck="false"
          id="geojson-textarea-editor"
        />
      </div>

      {/* Static status display */}
      <div className="bg-slate-950/45 backdrop-blur-xl border-t border-white/10 p-2.5 flex items-center justify-between text-xs font-sans">
        <div className="flex items-center gap-2 max-w-[80%]">
          {validation.isValid ? (
            <div className="flex items-center gap-1.5 text-emerald-400 font-medium" id="validation-valid-box">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Valid GeoJSON Code</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-rose-400 font-medium overflow-hidden" id="validation-error-box">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 animate-bounce" />
              <span className="truncate" title={validation.error}>{validation.error}</span>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-1.5 text-slate-400 text-[11px]" id="editor-sync-badge">
          <Info className="w-3.5 h-3.5 text-indigo-400" />
          <span>Auto-Sync is Live</span>
        </div>
      </div>
    </div>
  );
}
