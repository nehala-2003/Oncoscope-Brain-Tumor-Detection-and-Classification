from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from ai_model_service import BrainTumorDetector
import os
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app_instance: FastAPI):  # noqa: F811
    """Lifespan event handler for startup and shutdown"""
    # Startup
    try:
        # The model file should be in the parent directory of server
        model_path = os.path.join(os.path.dirname(__file__), '..', 'brain_tumor_densenet121 (1).h5')
        logger.info("Loading model from: %s", model_path)
        app_instance.state.detector = BrainTumorDetector(model_path)
        logger.info("Model loaded successfully")
    except Exception as e:
        logger.error("Failed to load model: %s", str(e))
        raise
    
    yield
    
    # Shutdown
    logger.info("Shutting down...")

app = FastAPI(title="Brain Tumor Detection API", lifespan=lifespan)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "model_loaded": hasattr(app.state, 'detector') and app.state.detector is not None
    }

@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    """
    Make a tumor prediction on an uploaded MRI image
    
    Returns:
        - tumorType: The predicted tumor type (glioma, meningioma, notumor, pituitary)
        - confidence: Confidence score (0-1)
        - allProbabilities: Probabilities for all tumor types
    """
    if not hasattr(app.state, 'detector') or app.state.detector is None:
        raise HTTPException(status_code=500, detail="Model not loaded")
    
    try:
        # Read the uploaded file
        contents = await file.read()
        
        # Make prediction
        result = app.state.detector.predict(contents)
        
        logger.info("Prediction made: %s with confidence %.2f", result['predicted_class'], result['confidence'])
        
        return {
            "tumorType": result['predicted_class'],
            "confidence": result['confidence'],
            "allProbabilities": result['probabilities']
        }
    except Exception as e:
        logger.error("Error during prediction: %s", str(e))
        raise HTTPException(status_code=400, detail=f"Error processing image: {str(e)}") from e

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
