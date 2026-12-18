import React from 'react';

const LoadingSpinner = ({ size = 'md', text = 'Loading studio data...' }) => {
  const sizeClasses = {
    sm: 'w-5 h-5 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-3">
      <div
        className={`${sizeClasses[size] || sizeClasses.md} border-aura-200 border-t-sage-600 rounded-full animate-spin`}
      />
      {text && <p className="text-xs uppercase tracking-wider text-aura-500 font-medium">{text}</p>}
    </div>
  );
};

export default LoadingSpinner;
