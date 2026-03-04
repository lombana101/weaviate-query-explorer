/**
 * StepByStepNarrative
 *
 * Horizontal stepper that drives the tutorial flow.
 * Shows: step pills → current step description → prev/next navigation.
 */

import React from 'react';
import { useApp } from '../context/AppContext';
import { STEPS } from '../context/AppContext';

export default function StepByStepNarrative() {
  const { currentStep, setCurrentStep } = useApp();

  return (
    <div className="bg-slate-900 border-b border-slate-800">
      {/* ── Step pills ── */}
      <div className="flex items-center gap-0 overflow-x-auto px-6 pt-4">
        {STEPS.map((step, idx) => {
          const done    = idx < currentStep;
          const active  = idx === currentStep;
          const future  = idx > currentStep;

          return (
            <React.Fragment key={step.id}>
              {/* Connector line */}
              {idx > 0 && (
                <div
                  className={`h-px flex-1 min-w-4 transition-colors duration-500 ${
                    done ? 'bg-indigo-500' : 'bg-slate-700'
                  }`}
                />
              )}

              {/* Step pill */}
              <button
                onClick={() => setCurrentStep(idx)}
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium
                  whitespace-nowrap transition-all duration-300 shrink-0 ${
                    active
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40'
                      : done
                        ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                        : 'bg-slate-800 text-slate-500 hover:bg-slate-700 hover:text-slate-300'
                  }`}
              >
                {/* Circle badge */}
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold
                    shrink-0 ${
                      active ? 'bg-white text-indigo-600' :
                      done   ? 'bg-indigo-500 text-white' :
                               'bg-slate-700 text-slate-400'
                    }`}
                >
                  {done ? '✓' : idx + 1}
                </span>
                <span className="hidden sm:inline">{step.short}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* ── Current step description ── */}
      <div className="px-6 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div>
            <p className="text-sm font-semibold text-white leading-tight">
              {STEPS[currentStep].title}
            </p>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed max-w-xl">
              {STEPS[currentStep].desc}
            </p>
          </div>
        </div>

        {/* Navigation */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-500 tabular-nums mr-2">
            {currentStep + 1} / {STEPS.length}
          </span>
          <button
            onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
            disabled={currentStep === 0}
            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700
              text-slate-300 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed
              transition-all"
          >
            ← Prev
          </button>
          <button
            onClick={() => setCurrentStep((s) => Math.min(STEPS.length - 1, s + 1))}
            disabled={currentStep === STEPS.length - 1}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600
              text-white hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed
              transition-all"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
