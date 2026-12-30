// LogModal.tsx
"use client";

import React, { useState } from "react";
import { X, Music, MessageSquare, BookOpen } from "lucide-react";
import LogFormTabs from "./LogFormTabs";

interface LogModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const LogModal: React.FC<LogModalProps> = ({ isOpen, onClose }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-[#5C5537]/20"
                onClick={onClose}
            />

            {/* Modal Container */}
            <div className="flex items-end sm:items-center justify-center min-h-[100dvh] sm:p-4">
                <div
                    className="relative bg-[#FFFBEb] rounded-t-xl sm:rounded-xl shadow-lg w-full max-w-2xl overflow-hidden"
                    onClick={(e) => e.stopPropagation()}>
                    {/* Modal Header */}
                    <div className="pt-5 px-6 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            
                            <h2 className="text-xl text-[#5C5537]">
                                What are you listening to?
                            </h2>
                        </div>
                        <button
                            onClick={onClose}
                            aria-label="Close" className="p-2">
                            <X className="w-6 h-6 text-[#5C5537]" />
                        </button>
                    </div>

                    {/* Modal Content */}
                    <div className="p-6">
                        <LogFormTabs onClose={onClose} />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LogModal;