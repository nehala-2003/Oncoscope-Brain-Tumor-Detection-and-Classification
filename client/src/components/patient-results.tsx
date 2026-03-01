import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import type { MriScan } from "@shared/schema";

interface ScanResult extends MriScan {
  doctor?: {
    firstName: string | null;
    lastName: string | null;
    specialization: string | null;
  };
}

const severityInfo: Record<string, { color: string; bgColor: string; icon: string; description: string }> = {
  low: {
    color: 'text-green-600',
    bgColor: 'bg-green-100',
    icon: 'fa-check-circle',
    description: 'No immediate intervention needed. Continue regular monitoring.'
  },
  moderate: {
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-100',
    icon: 'fa-exclamation-circle',
    description: 'Requires monitoring and follow-up appointments.'
  },
  high: {
    color: 'text-orange-600',
    bgColor: 'bg-orange-100',
    icon: 'fa-exclamation-triangle',
    description: 'Requires prompt medical attention. Please schedule an appointment soon.'
  },
  critical: {
    color: 'text-red-600',
    bgColor: 'bg-red-100',
    icon: 'fa-radiation',
    description: 'Immediate intervention required. Contact your healthcare provider urgently.'
  },
};

interface Props {
  onSelectDiagnosis?: (diagnosis: string | null) => void;
  selectedDiagnosis?: string | null;
}

export default function PatientResults({ onSelectDiagnosis, selectedDiagnosis }: Props) {
  const { toast } = useToast();

  const [selectedResult, setSelectedResult] = useState<ScanResult | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  // cleanup preview URL when dialog closes
  useEffect(() => {
    if (!showDetailsDialog && scanPreviewUrl) {
      window.URL.revokeObjectURL(scanPreviewUrl);
      setScanPreviewUrl(null);
    }
  }, [showDetailsDialog, scanPreviewUrl]);

  // Fetch only forwarded/verified scans for patient
  const { data: results, isLoading } = useQuery<ScanResult[]>({
    queryKey: ["/api/patient/results"],
    retry: false,
  });

  const handleViewResult = (result: ScanResult) => {
    setSelectedResult(result);
    setShowDetailsDialog(true);
    setZoom(1);

    // Fetch preview for inline viewing only (no download)
    (async () => {
      try {
        const res = await fetch(`/api/mri-scans/${result.id}/preview`, { credentials: 'include' });
        if (!res.ok) throw new Error('Preview fetch failed');
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        setScanPreviewUrl(url);
      } catch (err) {
        console.error('Preview load error', err);
        // fallback to server preview URL
        setScanPreviewUrl(`/api/mri-scans/${result.id}/preview`);
      }
    })();
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return 'Unknown date';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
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

  return (
    <Card className="border-0 shadow-lg overflow-hidden">
      <div className="h-1 gradient-primary"></div>
      <CardContent className="p-6">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-xl">
              <i className="fas fa-file-medical-alt text-primary text-lg"></i>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">My Scan Results</h3>
              <p className="text-xs text-muted-foreground">Verified results from your doctor</p>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-8">
            <div className="flex justify-center gap-1 mb-3">
              <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
            <p className="text-muted-foreground">Loading your results...</p>
          </div>
        ) : results && results.length > 0 ? (
          <div className="space-y-4">
            {results.map((result, index) => {
              const severity = severityInfo[result.severityLevel || ''];
              const tumorType = (result.doctorVerifiedTumorType || result.tumorType) || null;
              const tumorGrade = result.doctorVerifiedGrade || result.tumorGrade;
              const isSelected = selectedDiagnosis && tumorType && selectedDiagnosis.toLowerCase() === tumorType.toLowerCase();

              return (
                <div
                  key={result.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectDiagnosis?.(tumorType ? tumorType.toLowerCase() : null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectDiagnosis?.(tumorType ? tumorType.toLowerCase() : null);
                    }
                  }}
                  className={`group p-5 bg-card rounded-xl border border-border hover:border-primary/30 hover:shadow-lg transition-all duration-300 cursor-pointer ${isSelected ? 'ring-2 ring-primary/40' : ''}`}
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-start gap-4">
                    {/* Result Icon */}
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                      tumorType?.toLowerCase() === 'no tumor'
                        ? 'bg-gradient-to-br from-green-400 to-green-600'
                        : 'bg-gradient-to-br from-blue-400 to-blue-600'
                    }`}>
                      <i className={`${getTumorTypeIcon(tumorType)} text-xl text-white`}></i>
                    </div>

                    {/* Result Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-foreground">{result.fileName}</p>
                          <p className="text-sm text-muted-foreground">
                            <i className="fas fa-calendar-alt mr-1"></i>
                            {formatDate(result.forwardedToPatientAt || result.verifiedAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); handleViewResult(result); }}
                            className="shrink-0"
                          >
                            <i className="fas fa-eye mr-2"></i>
                            View Details
                          </Button>
                        </div>
                      </div>

                      {/* Doctor Verified Results */}
                      <div className="mt-3 p-4 bg-gradient-to-br from-primary/5 to-secondary/5 rounded-lg border border-primary/10">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                            <i className="fas fa-user-md mr-1.5"></i>
                            Doctor Verified
                          </span>
                          {severity && (
                            <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${severity.bgColor} ${severity.color}`}>
                              <i className={`fas ${severity.icon} mr-1`}></i>
                              {result.severityLevel?.charAt(0).toUpperCase()}{result.severityLevel?.slice(1)} Severity
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-muted-foreground">Diagnosis</p>
                            <p className="font-semibold text-foreground">{tumorType || 'Pending'}</p>
                          </div>
                          {tumorGrade && tumorType?.toLowerCase() !== 'no tumor' && (
                            <div>
                              <p className="text-muted-foreground">Grade</p>
                              <p className="font-semibold text-foreground">{tumorGrade}</p>
                            </div>
                          )}
                        </div>

                        {result.doctor && (
                          <p className="text-xs text-muted-foreground mt-3">
                            <i className="fas fa-stethoscope mr-1"></i>
                            Verified by Dr. {result.doctor.firstName} {result.doctor.lastName}
                            {result.doctor.specialization && ` (${result.doctor.specialization})`}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
            <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-file-medical text-muted-foreground text-2xl"></i>
            </div>
            <p className="text-foreground font-semibold mb-2">No Results Yet</p>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto">
              Your verified scan results from doctors will appear here once they are ready.
            </p>
          </div>
        )}
      </CardContent>

      {/* Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <i className="fas fa-file-medical-alt text-primary"></i>
              Scan Result Details
            </DialogTitle>
          </DialogHeader>

          {selectedResult && (
            <div className="space-y-4 py-4">
              {/* Scan Image */}
              <div className="p-3 bg-muted/50 rounded-lg mb-2 text-center">
                <div className="overflow-auto" style={{ maxHeight: '40vh' }}>
                  {scanPreviewUrl ? (
                    <img
                      src={scanPreviewUrl}
                      alt="Scan preview"
                      className="w-auto mx-auto rounded-md object-contain"
                      style={{ transform: `scale(${zoom})`, transformOrigin: 'center center', transition: 'transform 120ms ease' }}
                      draggable={false}
                      onError={(e) => {
                        // If blob URL fails, try direct API URL
                        const target = e.target as HTMLImageElement;
                        if (!target.src.includes('/api/')) {
                          target.src = `/api/mri-scans/${selectedResult.id}/preview`;
                        }
                      }}
                    />
                  ) : (
                    <div className="py-8 text-muted-foreground">
                      <i className="fas fa-spinner fa-spin text-2xl mb-2"></i>
                      <p className="text-sm">Loading scan preview...</p>
                    </div>
                  )}
                </div>
                {/* Zoom Controls */}
                <div className="flex items-center justify-center gap-2 mt-3">
                  <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setZoom(z => Math.min(z + 0.25, 3)); }}>
                    <i className="fas fa-search-plus"></i>
                  </Button>
                  <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setZoom(z => Math.max(z - 0.25, 0.5)); }}>
                    <i className="fas fa-search-minus"></i>
                  </Button>
                  <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setZoom(1); }}>
                    Reset
                  </Button>
                </div>
              </div>
              {/* File Info */}
              <div className="p-4 bg-muted/50 rounded-xl">
                <p className="font-semibold text-foreground mb-1">{selectedResult.fileName}</p>
                <p className="text-sm text-muted-foreground">
                  Result received on {formatDate(selectedResult.forwardedToPatientAt || selectedResult.verifiedAt)}
                </p>
              </div>

              {/* Severity Level */}
              {selectedResult.severityLevel && severityInfo[selectedResult.severityLevel] && (
                <div className={`p-4 rounded-xl ${severityInfo[selectedResult.severityLevel].bgColor}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <i className={`fas ${severityInfo[selectedResult.severityLevel].icon} ${severityInfo[selectedResult.severityLevel].color} text-xl`}></i>
                    <h4 className={`font-semibold ${severityInfo[selectedResult.severityLevel].color}`}>
                      {selectedResult.severityLevel.charAt(0).toUpperCase()}{selectedResult.severityLevel.slice(1)} Severity
                    </h4>
                  </div>
                  <p className={`text-sm ${severityInfo[selectedResult.severityLevel].color}`}>
                    {severityInfo[selectedResult.severityLevel].description}
                  </p>
                </div>
              )}

              {/* Diagnosis Details */}
              <div className="p-4 bg-primary/5 rounded-xl border border-primary/10">
                <h4 className="font-semibold text-foreground mb-3">Diagnosis</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Type</p>
                    <p className="font-semibold text-foreground text-lg">
                      {selectedResult.doctorVerifiedTumorType || selectedResult.tumorType || 'N/A'}
                    </p>
                  </div>
                  {(selectedResult.doctorVerifiedGrade || selectedResult.tumorGrade) && (
                    <div>
                      <p className="text-muted-foreground">Grade</p>
                      <p className="font-semibold text-foreground text-lg">
                        {selectedResult.doctorVerifiedGrade || selectedResult.tumorGrade}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Recommended Next Scan Date */}
              {selectedResult.recommendedNextScanDate && (
                <div className="p-4 bg-green-50 rounded-xl border border-green-200">
                  <h4 className="font-semibold text-green-800 mb-2">
                    <i className="fas fa-calendar-check mr-2"></i>
                    Recommended Next Scan
                  </h4>
                  <p className="text-green-700 text-lg font-semibold">
                    {new Date(selectedResult.recommendedNextScanDate).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                  <p className="text-green-600 text-sm mt-1">
                    Please schedule your next MRI scan on or around this date.
                  </p>
                </div>
              )}

              {/* Doctor's Notes */}
              {selectedResult.doctorNotes && (
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                  <h4 className="font-semibold text-blue-800 mb-2">
                    <i className="fas fa-comment-medical mr-2"></i>
                    Doctor's Notes
                  </h4>
                  <p className="text-blue-700 whitespace-pre-wrap">{selectedResult.doctorNotes}</p>
                </div>
              )}

              {/* Verifying Doctor */}
              {selectedResult.doctor && (
                <div className="p-4 bg-muted/50 rounded-xl">
                  <h4 className="font-semibold text-foreground mb-2">Verified By</h4>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center">
                      <i className="fas fa-user-md text-white"></i>
                    </div>
                    <div>
                      <p className="font-medium text-foreground">
                        Dr. {selectedResult.doctor.firstName} {selectedResult.doctor.lastName}
                      </p>
                      {selectedResult.doctor.specialization && (
                        <p className="text-sm text-muted-foreground">{selectedResult.doctor.specialization}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              <DialogFooter>
                <Button onClick={() => setShowDetailsDialog(false)} className="w-full">
                  <i className="fas fa-times mr-2"></i>
                  Close
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
