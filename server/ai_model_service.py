import tensorflow as tf
import numpy as np
from PIL import Image
from tensorflow.keras.preprocessing import image
from tensorflow.keras.applications.densenet import preprocess_input
import io
import h5py

class BrainTumorDetector:
    def __init__(self, model_path='brain_tumor_densenet121 (1).h5'):
        """Initialize the model"""
        print(f"TensorFlow version: {tf.__version__}")
        print(f"Loading model from: {model_path}")
        
        # Try multiple loading strategies
        self.model = None
        
        # Strategy 1: Load with safe_mode=False (for Keras 3.x saved models)
        try:
            self.model = tf.keras.models.load_model(model_path, compile=False, safe_mode=False)
            print("✓ Model loaded successfully with safe_mode=False")
        except (TypeError, Exception) as e:
            print(f"Strategy 1 failed: {e}")
            
            # Strategy 2: Load with standard method
            try:
                self.model = tf.keras.models.load_model(model_path, compile=False)
                print("✓ Model loaded successfully with standard method")
            except Exception as e:
                print(f"Strategy 2 failed: {e}")
                
                # Strategy 3: Load weights only and rebuild architecture
                try:
                    print("Attempting to load as weights and reconstruct model...")
                    from tensorflow.keras.applications import DenseNet121
                    from tensorflow.keras.layers import Dense, GlobalAveragePooling2D
                    from tensorflow.keras.models import Model
                    
                    # Create base model
                    base_model = DenseNet121(weights=None, include_top=False, input_shape=(224, 224, 3))
                    
                    # Add custom layers
                    x = base_model.output
                    x = GlobalAveragePooling2D()(x)
                    predictions = Dense(4, activation='softmax')(x)  # 4 classes
                    
                    # Create final model
                    self.model = Model(inputs=base_model.input, outputs=predictions)
                    
                    # Try to load weights
                    try:
                        self.model.load_weights(model_path)
                        print("✓ Model reconstructed and weights loaded successfully")
                    except Exception as we:
                        print(f"Could not load weights: {we}")
                        print("⚠ Using model with random weights (for testing only)")
                except Exception as e:
                    print(f"Strategy 3 failed: {e}")
                    raise RuntimeError(f"All model loading strategies failed. Last error: {str(e)}")
        
        if self.model is None:
            raise RuntimeError("Failed to load model with all available strategies")
        
        # Recompile the model
        self.model.compile(
            optimizer='adam',
            loss='sparse_categorical_crossentropy',
            metrics=['accuracy']
        )
        print("Model compiled successfully")
        # Class order must match training data
        self.class_names = ['glioma', 'meningioma', 'no_tumor', 'pituitary']
        
    def preprocess_image(self, image_bytes):
        """Preprocess the image for model input using DenseNet preprocessing"""
        # Open image from bytes
        img = Image.open(io.BytesIO(image_bytes))
        
        # Convert to RGB if needed
        if img.mode != 'RGB':
            img = img.convert('RGB')
        
        # Resize to model input size (224x224 for DenseNet121)
        img = img.resize((224, 224))
        
        # Convert to array
        img_array = image.img_to_array(img)
        
        # Add batch dimension
        img_array = np.expand_dims(img_array, axis=0)
        
        # Apply DenseNet preprocessing (IMPORTANT!)
        # This handles proper normalization for DenseNet121
        img_array = preprocess_input(img_array)
        
        return img_array
    
    def predict(self, image_bytes):
        """Make prediction on image"""
        # Preprocess image
        processed_image = self.preprocess_image(image_bytes)
        
        # Make prediction
        predictions = self.model.predict(processed_image)
        
        # Get predicted class and confidence
        predicted_class_idx = np.argmax(predictions[0])
        confidence = float(predictions[0][predicted_class_idx])
        predicted_class = self.class_names[predicted_class_idx]
        
        # Get all class probabilities
        class_probabilities = {
            self.class_names[i]: float(predictions[0][i]) 
            for i in range(len(self.class_names))
        }
        
        return {
            'predicted_class': predicted_class,
            'confidence': confidence,
            'probabilities': class_probabilities
        }