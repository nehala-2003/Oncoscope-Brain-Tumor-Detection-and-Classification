import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MriScan } from "@shared/schema";

interface MriUploadProps {
  scans: MriScan[] | undefined;
  isLoading: boolean;
}

export default function MriUpload({ scans, isLoading }: MriUploadProps) {
  const [showUpload, setShowUpload] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedScan, setSelectedScan] = useState<MriScan | null>(null);
  const [showScanDetails, setShowScanDetails] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleViewScan = (scan: MriScan) => {
    setSelectedScan(scan);
    setShowScanDetails(true);
  };

  const handleDownloadScan = async (scan: MriScan) => {
    try {
      // Fetch the scan file from the uploads directory
      const response = await fetch(`/api/uploads/${scan.filePath?.split('/').pop() || scan.fileName}`, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to download file');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = scan.fileName || 'mri-scan';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Download Started",
        description: `Downloading ${scan.fileName}`,
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: "Unable to download the scan file. Please try again.",
        variant: "destructive",
      });
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('mriFile', file);

      const response = await fetch('/api/mri-scans/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const text = await response.text();
        // prefer server-provided message if any
        const msg = text || `Upload failed with status ${response.status}`;
        throw new Error(msg);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Upload Successful",
        description: "Your MRI scan has been uploaded and is being analyzed.",
      });
      setShowUpload(false);
      setUploadProgress(0);
      queryClient.invalidateQueries({ queryKey: ["/api/mri-scans"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: (error) => {
      const message = (error && (error as any).message) ? (error as any).message : 'Failed to upload MRI scan. Please try again.';
      toast({
        title: "Upload Failed",
        description: message,
        variant: "destructive",
      });
      console.error("Upload error:", error);
      setUploadProgress(0);
    },
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = /\.(dcm|jpg|jpeg|png)$/i;
    if (!allowedTypes.test(file.name)) {
      toast({
        title: "Invalid File Type",
        description: "Please upload a DICOM, JPEG, or PNG file.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (50MB)
    if (file.size > 50 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please upload a file smaller than 50MB.",
        variant: "destructive",
      });
      return;
    }

    // Simulate upload progress
    setUploadProgress(0);
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 200);

    uploadMutation.mutate(file);
  };

  const formatScanDate = (date: string | Date | null) => {
    if (!date) return 'Unknown date';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getGradeColor = (grade: string | null) => {
    if (!grade) return "bg-gray-100 text-gray-800";
    
    switch (grade) {
      case "Grade I":
        return "bg-green-100 text-green-800";
      case "Grade II":
        return "bg-blue-100 text-blue-800";
      case "Grade III":
        return "bg-orange-100 text-orange-800";
      case "Grade IV":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getTumorTypeIcon = (tumorType: string | null) => {
    if (!tumorType) return "fas fa-question-circle";
    const type = tumorType.toLowerCase();
    switch (type) {
      case "glioma":
        return "fas fa-brain";
      case "meningioma":
        return "fas fa-shield-alt";
      case "pituitary":
        return "fas fa-heart";
      case "no tumor":
        return "fas fa-check-circle";
      default:
        return "fas fa-circle";
    }
  };

  const getTumorTypeDescription = (tumorType: string | null) => {
    if (!tumorType) return "";
    const type = tumorType.toLowerCase();
    switch (type) {
      case "glioma":
        return "Glioma - Tumor arising from glial cells";
      case "meningioma":
        return "Meningioma - Tumor of the meninges";
      case "pituitary":
        return "Pituitary - Tumor of the pituitary gland";
      case "no tumor":
        return "No Tumor Detected - Normal scan";
      default:
        return tumorType;
    }
  };

  return (
    <Card className="border-0 shadow-lg overflow-hidden">
      {/* Card Header with gradient accent */}
      <div className="h-1 gradient-primary"></div>
      <CardContent className="p-6">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-xl">
              <i className="fas fa-brain text-primary text-lg"></i>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">MRI Scan Analysis</h3>
              <p className="text-xs text-muted-foreground">AI-powered tumor detection</p>
            </div>
          </div>
          <Button
            onClick={() => setShowUpload(!showUpload)}
            className="gradient-primary shadow-md hover:shadow-lg transition-all"
            data-testid="button-new-scan"
          >
            <i className="fas fa-plus mr-2"></i>New Scan
          </Button>
        </div>

        {/* Upload Interface */}
        {showUpload && (
          <div className="mb-6 p-6 border-2 border-dashed border-primary/30 rounded-2xl bg-gradient-to-br from-primary/5 to-secondary/5 hover:border-primary/50 transition-colors">
            <div className="text-center">
              <div className="w-16 h-16 gradient-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                <i className="fas fa-cloud-upload-alt text-white text-2xl"></i>
              </div>
              <p className="text-lg font-semibold text-foreground mb-2">Upload MRI Scan</p>
              <p className="text-sm text-muted-foreground mb-4">
                Drag and drop or click to select • DICOM, JPEG, PNG (Max 50MB)
              </p>
              
              {uploadMutation.isPending && (
                <div className="mb-4 max-w-xs mx-auto">
                  <div className="relative w-full bg-muted rounded-full h-3 overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 gradient-primary rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <i className="fas fa-spinner fa-spin text-primary"></i>
                    <p className="text-sm text-muted-foreground">
                      Uploading... {uploadProgress}%
                    </p>
                  </div>
                </div>
              )}
              
              <input
                type="file"
                id="mriFile"
                className="hidden"
                accept=".dcm,.jpg,.jpeg,.png"
                onChange={handleFileUpload}
                disabled={uploadMutation.isPending}
                data-testid="input-mri-file"
              />
              <Button
                onClick={() => document.getElementById('mriFile')?.click()}
                variant="outline"
                className="px-8 py-5 border-2 hover:border-primary hover:bg-primary/5 transition-all"
                disabled={uploadMutation.isPending}
                data-testid="button-choose-file"
              >
                <i className="fas fa-folder-open mr-2"></i>
                Choose File
              </Button>
            </div>
          </div>
        )}

        {/* Recent Scans */}
        <div className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">
              <div className="flex justify-center gap-1 mb-3">
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <p className="text-muted-foreground">Loading your scans...</p>
            </div>
          ) : scans && scans.length > 0 ? (
            scans.map((scan, index) => (
              <div
                key={scan.id}
                className="group p-5 bg-card rounded-xl border border-border hover:border-primary/30 hover:shadow-lg transition-all duration-300"
                style={{ animationDelay: `${index * 100}ms` }}
                data-testid={`scan-${scan.id}`}
              >
                <div className="flex items-start gap-4">
                  {/* Scan Icon */}
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                    scan.tumorType?.toLowerCase() === 'no tumor' 
                      ? 'bg-gradient-to-br from-green-400 to-green-600' 
                      : 'bg-gradient-to-br from-blue-400 to-blue-600'
                  }`}>
                    <i className={`${getTumorTypeIcon(scan.tumorType)} text-xl text-white`}></i>
                  </div>
                  
                  {/* Scan Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-foreground truncate" data-testid={`scan-name-${scan.id}`}>
                          {scan.fileName}
                        </p>
                        <p className="text-sm text-muted-foreground" data-testid={`scan-date-${scan.id}`}>
                          <i className="fas fa-calendar-alt mr-1"></i>
                          {formatScanDate(scan.scanDate)}
                        </p>
                      </div>
                      
                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          className="p-2 text-muted-foreground hover:text-primary rounded-lg hover:bg-primary/10 transition-all"
                          title="View details"
                          data-testid={`button-view-${scan.id}`}
                          onClick={() => handleViewScan(scan)}
                        >
                          <i className="fas fa-eye"></i>
                        </button>
                        <button
                          className="p-2 text-muted-foreground hover:text-primary rounded-lg hover:bg-primary/10 transition-all"
                          title="Download"
                          data-testid={`button-download-${scan.id}`}
                          onClick={() => handleDownloadScan(scan)}
                        >
                          <i className="fas fa-download"></i>
                        </button>
                      </div>
                    </div>
                    
                    {/* AI Detection Results */}
                    <div className="mt-3">
                      {scan.analysisComplete && scan.tumorType ? (
                        <div className="p-3 bg-muted/50 rounded-lg border border-border">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold gradient-primary text-white">
                              <i className="fas fa-microchip mr-1.5"></i>
                              AI Detection
                            </span>
                            {scan.tumorGrade && (
                              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getGradeColor(scan.tumorGrade)}`}>
                                {scan.tumorGrade}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-medium text-foreground mb-2">
                            {getTumorTypeDescription(scan.tumorType)}
                          </p>
                          {scan.confidence && (
                            <div>
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-xs text-muted-foreground">Confidence</span>
                                <span className="text-xs font-bold text-primary">{scan.confidence}%</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                                <div
                                  className="h-full gradient-primary rounded-full transition-all duration-700"
                                  style={{ width: `${Math.min(Number(scan.confidence) || 0, 100)}%` }}
                                ></div>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg border border-blue-100">
                          <i className="fas fa-spinner fa-spin text-primary"></i>
                          <span className="text-sm text-muted-foreground">
                            {scan.analysisComplete ? "Analysis ready" : "AI analysis in progress..."}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
              <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-file-medical text-muted-foreground text-2xl"></i>
              </div>
              <p className="text-foreground font-semibold mb-2">No Scans Yet</p>
              <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                Upload your first MRI scan to get started with AI-powered tumor detection
              </p>
            </div>
          )}
        </div>
      </CardContent>

      {/* Scan Details Dialog */}
      <Dialog open={showScanDetails} onOpenChange={setShowScanDetails}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <i className="fas fa-file-medical text-primary"></i>
              </div>
              <span>Scan Details</span>
            </DialogTitle>
          </DialogHeader>
          
          {selectedScan && (
            <div className="space-y-6">
              {/* Scan Image Preview */}
              <div className="relative aspect-video bg-muted rounded-xl overflow-hidden border border-border">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className={`w-24 h-24 rounded-2xl flex items-center justify-center ${
                    selectedScan.tumorType?.toLowerCase() === 'no tumor' 
                      ? 'bg-gradient-to-br from-green-400 to-green-600' 
                      : 'bg-gradient-to-br from-blue-400 to-blue-600'
                  }`}>
                    <i className={`${getTumorTypeIcon(selectedScan.tumorType)} text-4xl text-white`}></i>
                  </div>
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex justify-between items-center">
                  <span className="px-3 py-1.5 bg-black/60 text-white text-xs rounded-full backdrop-blur-sm">
                    <i className="fas fa-calendar-alt mr-1.5"></i>
                    {formatScanDate(selectedScan.scanDate)}
                  </span>
                  {selectedScan.analysisComplete && (
                    <span className="px-3 py-1.5 bg-green-500/80 text-white text-xs rounded-full backdrop-blur-sm">
                      <i className="fas fa-check-circle mr-1.5"></i>
                      Analyzed
                    </span>
                  )}
                </div>
              </div>

              {/* Scan Info Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-muted/50 rounded-xl border border-border">
                  <p className="text-xs text-muted-foreground mb-1">File Name</p>
                  <p className="font-medium text-sm truncate">{selectedScan.fileName}</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-xl border border-border">
                  <p className="text-xs text-muted-foreground mb-1">Scan Date</p>
                  <p className="font-medium text-sm">{formatScanDate(selectedScan.scanDate)}</p>
                </div>
              </div>

              {/* AI Analysis Results */}
              {selectedScan.analysisComplete && selectedScan.tumorType && (
                <div className="p-4 bg-gradient-to-br from-primary/5 to-secondary/5 rounded-xl border border-primary/20">
                  <div className="flex items-center gap-2 mb-4">
                    <i className="fas fa-microchip text-primary"></i>
                    <h4 className="font-semibold">AI Analysis Results</h4>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Detection</span>
                      <span className="font-semibold">{getTumorTypeDescription(selectedScan.tumorType)}</span>
                    </div>
                    
                    {selectedScan.tumorGrade && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Grade</span>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getGradeColor(selectedScan.tumorGrade)}`}>
                          {selectedScan.tumorGrade}
                        </span>
                      </div>
                    )}
                    
                    {selectedScan.confidence && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-muted-foreground">Confidence Level</span>
                          <span className="font-bold text-primary">{selectedScan.confidence}%</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                          <div
                            className="h-full gradient-primary rounded-full transition-all duration-700"
                            style={{ width: `${Math.min(Number(selectedScan.confidence) || 0, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => handleDownloadScan(selectedScan)}
                >
                  <i className="fas fa-download mr-2"></i>
                  Download Scan
                </Button>
                <Button
                  className="flex-1 gradient-primary"
                  onClick={() => setShowScanDetails(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
