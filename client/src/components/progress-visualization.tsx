import { Card, CardContent } from "@/components/ui/card";
import type { MriScan } from "@shared/schema";

interface ProgressVisualizationProps {
  scans: MriScan[] | undefined;
}

export default function ProgressVisualization({ scans }: ProgressVisualizationProps) {
  const getProgressData = () => {
    if (!scans || scans.length === 0) return null;

    const latestScan = scans[0];
    const previousScan = scans[1];

    let progressPercentage = 75; // Default progress
    let trend = "stable";
    let trendColor = "text-blue-600";
    let trendBgColor = "bg-blue-500/10";
    let trendIcon = "fas fa-minus";

    if (latestScan.tumorSize && previousScan?.tumorSize) {
      const latestSize = parseFloat(latestScan.tumorSize);
      const previousSize = parseFloat(previousScan.tumorSize);
      const improvement = (previousSize - latestSize) / previousSize;
      
      progressPercentage = Math.min(95, Math.max(10, 75 + (improvement * 100)));
      
      if (improvement > 0.1) {
        trend = "Improving";
        trendColor = "text-green-600";
        trendBgColor = "bg-green-500/10";
        trendIcon = "fas fa-arrow-up";
      } else if (improvement < -0.1) {
        trend = "Needs attention";
        trendColor = "text-orange-600";
        trendBgColor = "bg-orange-500/10";
        trendIcon = "fas fa-arrow-down";
      } else {
        trend = "Stable";
        trendColor = "text-blue-600";
        trendBgColor = "bg-blue-500/10";
        trendIcon = "fas fa-minus";
      }
    }

    const strokeDasharray = 2 * Math.PI * 36; // Circumference for r=36
    const strokeDashoffset = strokeDasharray * (1 - progressPercentage / 100);

    return {
      progressPercentage: Math.round(progressPercentage),
      trend,
      trendColor,
      trendBgColor,
      trendIcon,
      strokeDasharray,
      strokeDashoffset,
      currentSize: latestScan.tumorSize || "N/A",
      currentGrade: latestScan.tumorGrade || "N/A",
      improvement: previousScan ? 
        (latestScan.tumorSize && previousScan.tumorSize ? 
          `${Math.round((parseFloat(previousScan.tumorSize) - parseFloat(latestScan.tumorSize)) / parseFloat(previousScan.tumorSize) * 100)}% from baseline` 
          : "N/A") 
        : "Baseline scan",
      gradeImprovement: previousScan && latestScan.tumorGrade !== previousScan.tumorGrade ? 
        `Improved from ${previousScan.tumorGrade}` : 
        "No grade change",
    };
  };

  const progressData = getProgressData();

  return (
    <Card className="border-0 shadow-lg overflow-hidden">
      <div className="h-1 gradient-primary"></div>
      <CardContent className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 bg-teal-500/10 rounded-xl">
            <i className="fas fa-chart-line text-teal-600 text-lg"></i>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Treatment Progress</h3>
            <p className="text-xs text-muted-foreground">Track your health journey</p>
          </div>
        </div>

        {progressData ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-gradient-to-r from-primary/5 to-secondary/5 rounded-2xl p-4">
              <div className="flex items-center gap-5">
                {/* Circular Progress */}
                <div className="relative">
                  <svg className="w-24 h-24 transform -rotate-90">
                    {/* Background circle */}
                    <circle
                      cx="48"
                      cy="48"
                      r="36"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="transparent"
                      className="text-muted"
                    />
                    {/* Progress circle with gradient */}
                    <circle
                      cx="48"
                      cy="48"
                      r="36"
                      strokeWidth="8"
                      fill="transparent"
                      strokeDasharray={progressData.strokeDasharray}
                      strokeDashoffset={progressData.strokeDashoffset}
                      strokeLinecap="round"
                      className="text-primary transition-all duration-1000 ease-out"
                      style={{ stroke: 'url(#progressGradient)' }}
                      data-testid="progress-circle"
                    />
                    <defs>
                      <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="hsl(217, 91%, 60%)" />
                        <stop offset="100%" stopColor="hsl(173, 58%, 39%)" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span 
                      className="text-2xl font-bold gradient-text"
                      data-testid="progress-percentage"
                    >
                      {progressData.progressPercentage}%
                    </span>
                  </div>
                </div>
                
                <div>
                  <h4 className="font-semibold text-foreground text-lg">Overall Progress</h4>
                  <p className="text-sm text-muted-foreground">Treatment response tracking</p>
                </div>
              </div>
              
              {/* Trend Badge */}
              <div className={`px-4 py-2 rounded-xl ${progressData.trendBgColor}`}>
                <div className="flex items-center gap-2">
                  <i className={`${progressData.trendIcon} ${progressData.trendColor}`}></i>
                  <span className={`font-semibold ${progressData.trendColor}`} data-testid="progress-trend">
                    {progressData.trend}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">vs. baseline</p>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 bg-card rounded-xl border border-border hover:border-primary/30 hover:shadow-md transition-all">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center">
                    <i className="fas fa-ruler text-blue-600 text-sm"></i>
                  </div>
                </div>
                <div className="text-2xl font-bold text-foreground" data-testid="current-tumor-size">
                  {progressData.currentSize}
                  {progressData.currentSize !== "N/A" && <span className="text-sm text-muted-foreground ml-1">cm</span>}
                </div>
                <div className="text-xs text-muted-foreground mb-1">Current Size</div>
                <div className="text-xs text-green-600 font-medium" data-testid="size-improvement">
                  {progressData.improvement}
                </div>
              </div>
              
              <div className="p-4 bg-card rounded-xl border border-border hover:border-primary/30 hover:shadow-md transition-all">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 bg-purple-500/10 rounded-lg flex items-center justify-center">
                    <i className="fas fa-layer-group text-purple-600 text-sm"></i>
                  </div>
                </div>
                <div className="text-2xl font-bold text-foreground" data-testid="current-grade">
                  {progressData.currentGrade}
                </div>
                <div className="text-xs text-muted-foreground mb-1">Current Grade</div>
                <div className="text-xs text-blue-600 font-medium" data-testid="grade-improvement">
                  {progressData.gradeImprovement}
                </div>
              </div>
              
              <div className="p-4 bg-card rounded-xl border border-border hover:border-primary/30 hover:shadow-md transition-all">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 bg-teal-500/10 rounded-lg flex items-center justify-center">
                    <i className="fas fa-calendar-alt text-teal-600 text-sm"></i>
                  </div>
                </div>
                <div className="text-2xl font-bold text-foreground" data-testid="next-scan">
                  3 wks
                </div>
                <div className="text-xs text-muted-foreground mb-1">Next Scan</div>
                <div className="text-xs text-primary font-medium">
                  {new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toLocaleDateString()}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
            <div className="w-16 h-16 bg-teal-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-chart-line text-teal-500 text-2xl"></i>
            </div>
            <p className="text-foreground font-semibold mb-2">No Progress Data Yet</p>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto">
              Upload your MRI scans to start tracking your treatment progress over time
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
