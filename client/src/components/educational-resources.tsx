import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface EducationalResource {
  id: string;
  title: string;
  description: string | null;
  content: string;
  category: string;
  resourceType?: string | null;
  videoUrl?: string | null;
  externalUrl?: string | null;
  source?: string | null;
  readingTime: number | null;
  iconClass: string | null;
  thumbnailUrl?: string | null;
  createdAt: Date | null;
}

interface MriScan {
  id: string;
  tumorType: string | null;
  analysisComplete: boolean | null;
}

interface PersonalizedResourcesResponse {
  resources: EducationalResource[];
  diagnosis: string | null;
  hasDiagnosis: boolean;
}

export default function EducationalResources({ selectedDiagnosis }: { selectedDiagnosis?: string | null }) {
  const [selectedResource, setSelectedResource] = useState<EducationalResource | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [selectedTumorType, setSelectedTumorType] = useState<string | null>(null);
  
  // Get the user's latest MRI scan to check for diagnosis
  const { data: scans } = useQuery<MriScan[]>({
    queryKey: ["/api/mri-scans"],
    retry: false,
  });

  // Find the latest diagnosed scan
  const diagnosedScan = scans?.find(s => s.tumorType && s.analysisComplete);
  const defaultTumorType = diagnosedScan?.tumorType?.toLowerCase();
  
  // Use selectedDiagnosis (from parent) first, then local selection, then default diagnosed one
  const tumorType = (selectedDiagnosis && selectedDiagnosis.toLowerCase()) || selectedTumorType || defaultTumorType;

  // Get ALL resources (we'll filter on frontend)
  const { data: allResources, isLoading } = useQuery<EducationalResource[]>({
    queryKey: ["/api/educational-resources"],
    retry: false,
  });

  // Filter resources to only show the selected tumor type + support resources
  const filteredByDiagnosis = allResources?.filter(r => {
    const category = r.category.toLowerCase();
    // Show resources matching the tumor type or general support/treatment resources
    return category === tumorType || category === "support" || category === "treatment";
  });

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "glioma":
        return "bg-blue-100 text-blue-700 border-blue-200";
      case "meningioma":
        return "bg-purple-100 text-purple-700 border-purple-200";
      case "pituitary":
        return "bg-teal-100 text-teal-700 border-teal-200";
      case "support":
        return "bg-pink-100 text-pink-700 border-pink-200";
      case "treatment":
        return "bg-red-100 text-red-700 border-red-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getResourceTypeIcon = (resourceType: string | null | undefined) => {
    switch (resourceType) {
      case "video":
        return "fas fa-play-circle";
      case "external_link":
        return "fas fa-external-link-alt";
      case "support_group":
        return "fas fa-users";
      default:
        return "fas fa-file-alt";
    }
  };

  const getResourceTypeBadge = (resourceType: string | null | undefined) => {
    switch (resourceType) {
      case "video":
        return { label: "Video", color: "bg-red-500" };
      case "external_link":
        return { label: "Medical Resource", color: "bg-blue-500" };
      case "support_group":
        return { label: "Support", color: "bg-green-500" };
      default:
        return { label: "Article", color: "bg-gray-500" };
    }
  };

  const getTumorDisplayName = (type: string | undefined) => {
    if (!type) return "";
    switch (type.toLowerCase()) {
      case "glioma": return "Glioma";
      case "meningioma": return "Meningioma";
      case "pituitary": return "Pituitary Tumor";
      case "notumor": return "No Tumor Detected";
      default: return type;
    }
  };

  const displayResources = filteredByDiagnosis?.filter(r => {
    if (activeTab === "all") return true;
    if (activeTab === "videos") return r.resourceType === "video";
    if (activeTab === "articles") return r.resourceType === "article" || r.resourceType === "external_link";
    if (activeTab === "support") return r.category === "support";
    return true;
  });

  const openResource = (resource: EducationalResource) => {
    if (resource.resourceType === "external_link" && resource.externalUrl) {
      window.open(resource.externalUrl, "_blank", "noopener,noreferrer");
    } else {
      setSelectedResource(resource);
    }
  };

  // Show prompt to upload MRI if no diagnosis, but still allow browsing
  if (!diagnosedScan && !selectedTumorType) {
    return (
      <Card className="educational-resources">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-foreground">Educational Resources</h3>
            <Select 
              value={selectedTumorType || ""} 
              onValueChange={(value) => setSelectedTumorType(value)}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Browse by type..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="glioma">Glioma</SelectItem>
                <SelectItem value="meningioma">Meningioma</SelectItem>
                <SelectItem value="pituitary">Pituitary</SelectItem>
                <SelectItem value="notumor">No Tumor</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="text-center py-8 bg-muted/30 rounded-lg border-2 border-dashed border-muted-foreground/20">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-brain text-primary text-2xl"></i>
            </div>
            <h4 className="font-medium text-foreground mb-2">Upload Your MRI Scan First</h4>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-4">
              Once your MRI scan is analyzed, we'll show personalized resources. Or use the dropdown above to browse resources by tumor type.
            </p>
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <i className="fas fa-search"></i>
              <span>Select a tumor type above to browse resources</span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="educational-resources">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-foreground">Educational Resources</h3>
            <Select 
              value={tumorType || "glioma"} 
              onValueChange={(value) => setSelectedTumorType(value)}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="glioma">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    Glioma
                  </span>
                </SelectItem>
                <SelectItem value="meningioma">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                    Meningioma
                  </span>
                </SelectItem>
                <SelectItem value="pituitary">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-teal-500"></span>
                    Pituitary
                  </span>
                </SelectItem>
                <SelectItem value="notumor">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                    No Tumor
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Diagnosis Info Banner */}
          <div className="mb-4 p-3 bg-primary/5 rounded-lg border border-primary/20">
            <p className="text-sm text-foreground">
              <i className="fas fa-info-circle text-primary mr-2"></i>
              {defaultTumorType && tumorType === defaultTumorType ? (
                <>Showing resources for <strong>{getTumorDisplayName(tumorType)}</strong> (your diagnosis)</>
              ) : (
                <>Browsing resources for <strong>{getTumorDisplayName(tumorType)}</strong></>
              )}
            </p>
          </div>

          {/* Filter Tabs */}
          <Tabs defaultValue="all" className="mb-4" onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="all" className="text-xs">
                <i className="fas fa-th-large mr-1 hidden sm:inline"></i>All
              </TabsTrigger>
              <TabsTrigger value="articles" className="text-xs">
                <i className="fas fa-book mr-1 hidden sm:inline"></i>Articles
              </TabsTrigger>
              <TabsTrigger value="support" className="text-xs">
                <i className="fas fa-hands-helping mr-1 hidden sm:inline"></i>Support
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              <i className="fas fa-spinner fa-spin text-2xl mb-2"></i>
              <p>Loading resources for {getTumorDisplayName(tumorType)}...</p>
            </div>
          ) : displayResources && displayResources.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-2">
              {displayResources.map((resource) => {
                const typeBadge = getResourceTypeBadge(resource.resourceType);
                return (
                  <div
                    key={resource.id}
                    className="group p-4 border border-border rounded-lg hover:shadow-lg hover:border-primary/50 transition-all cursor-pointer bg-card"
                    onClick={() => openResource(resource)}
                  >
                    {/* Video Thumbnail */}
                    {resource.resourceType === "video" && resource.thumbnailUrl && (
                      <div className="relative mb-3 rounded-md overflow-hidden">
                        <img 
                          src={resource.thumbnailUrl} 
                          alt={resource.title}
                          className="w-full h-32 object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/50 transition-colors">
                          <i className="fas fa-play-circle text-white text-4xl"></i>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3">
                      <div className={`p-2.5 rounded-lg ${getCategoryColor(resource.category)} shrink-0`}>
                        <i className={resource.iconClass || getResourceTypeIcon(resource.resourceType)}></i>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-medium text-foreground line-clamp-2 group-hover:text-primary transition-colors">
                            {resource.title}
                          </h4>
                          {resource.resourceType === "external_link" && (
                            <i className="fas fa-external-link-alt text-muted-foreground text-xs shrink-0 mt-1"></i>
                          )}
                        </div>
                        
                        {resource.source && (
                          <p className="text-xs text-primary font-medium mt-1">
                            <i className="fas fa-hospital mr-1"></i>
                            {resource.source}
                          </p>
                        )}
                        
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                          {resource.description}
                        </p>
                        
                        <div className="flex items-center flex-wrap gap-2 mt-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full text-white ${typeBadge.color}`}>
                            {typeBadge.label}
                          </span>
                          {resource.readingTime && (
                            <span className="text-xs text-muted-foreground">
                              <i className="fas fa-clock mr-1"></i>
                              {resource.readingTime} min
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <i className="fas fa-filter text-4xl text-muted-foreground mb-4"></i>
              <p className="text-foreground font-medium mb-2">No Resources in This Category</p>
              <p className="text-sm text-muted-foreground">
                Try selecting a different filter above
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Resource Detail Modal */}
      <Dialog open={!!selectedResource} onOpenChange={() => setSelectedResource(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selectedResource && (
            <>
              <DialogHeader>
                <div className="flex items-start gap-3">
                  <div className={`p-3 rounded-lg ${getCategoryColor(selectedResource.category)} shrink-0`}>
                    <i className={`${selectedResource.iconClass || 'fas fa-info'} text-lg`}></i>
                  </div>
                  <div className="flex-1">
                    <DialogTitle className="text-xl leading-tight">{selectedResource.title}</DialogTitle>
                    <DialogDescription className="flex items-center flex-wrap gap-2 mt-2">
                      {selectedResource.source && (
                        <Badge variant="secondary" className="text-xs">
                          <i className="fas fa-hospital mr-1"></i>
                          {selectedResource.source}
                        </Badge>
                      )}
                      <Badge variant="outline" className="text-xs capitalize">
                        {selectedResource.category}
                      </Badge>
                      {selectedResource.readingTime && (
                        <span className="text-xs text-muted-foreground">
                          <i className="fas fa-clock mr-1"></i>
                          {selectedResource.readingTime} min
                        </span>
                      )}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              
              <div className="mt-4">
                {/* Video Embed */}
                {selectedResource.resourceType === "video" && selectedResource.videoUrl && (
                  <div className="mb-4 rounded-lg overflow-hidden bg-black aspect-video">
                    <iframe
                      src={selectedResource.videoUrl}
                      title={selectedResource.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}

                {/* Description */}
                <p className="text-muted-foreground italic mb-4 text-sm">
                  {selectedResource.description}
                </p>

                {/* Content */}
                <div className="prose prose-sm max-w-none text-foreground">
                  <div className="whitespace-pre-wrap bg-muted/30 p-4 rounded-lg">
                    {selectedResource.content}
                  </div>
                </div>

                {/* External Link Button */}
                {selectedResource.externalUrl && (
                  <div className="mt-4 p-4 bg-primary/5 rounded-lg border border-primary/20">
                    <p className="text-sm text-muted-foreground mb-3">
                      <i className="fas fa-info-circle mr-2"></i>
                      For the complete resource, visit the official source:
                    </p>
                    <Button 
                      onClick={() => window.open(selectedResource.externalUrl!, "_blank", "noopener,noreferrer")}
                      className="w-full sm:w-auto"
                    >
                      <i className="fas fa-external-link-alt mr-2"></i>
                      Visit {selectedResource.source || "External Resource"}
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedResource(null)}>
                  Close
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
