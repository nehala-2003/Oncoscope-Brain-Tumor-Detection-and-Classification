import React, { useState } from 'react';

const ScanUpload = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setResult(null);
      setError(null);
      
      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError('Please select a file first');
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('http://localhost:5000/api/analyze-scan', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        setResult(data);
      } else {
        setError(data.error || 'Analysis failed');
      }
    } catch (err) {
      setError('Failed to connect to server: ' + err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="scan-upload-container">
      <div className="upload-section">
        <h2>Upload MRI Scan</h2>
        
        <div className="file-input-wrapper">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            id="file-upload"
          />
          <label htmlFor="file-upload" className="file-upload-label">
            {selectedFile ? selectedFile.name : 'Choose File'}
          </label>
        </div>

        {preview && (
          <div className="preview-section">
            <h3>Preview</h3>
            <img src={preview} alt="MRI Preview" className="preview-image" />
          </div>
        )}

        <button
          onClick={handleAnalyze}
          disabled={!selectedFile || analyzing}
          className="analyze-button"
        >
          {analyzing ? 'Analyzing...' : 'Analyze Scan'}
        </button>

        {error && (
          <div className="error-message">
            <p>{error}</p>
          </div>
        )}

        {result && (
          <div className="results-section">
            <h3>Analysis Results</h3>
            <div className="result-card">
              <div className="prediction">
                <strong>Prediction:</strong> 
                <span className={`prediction-label ${result.prediction}`}>
                  {result.prediction.toUpperCase()}
                </span>
              </div>
              <div className="confidence">
                <strong>Confidence:</strong> 
                {(result.confidence * 100).toFixed(2)}%
              </div>
              
              <div className="probabilities">
                <h4>Detailed Probabilities:</h4>
                {Object.entries(result.probabilities).map(([className, prob]) => (
                  <div key={className} className="probability-item">
                    <span>{className}:</span>
                    <div className="progress-bar">
                      <div 
                        className="progress-fill"
                        style={{ width: `${prob * 100}%` }}
                      />
                    </div>
                    <span>{(prob * 100).toFixed(2)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ScanUpload;