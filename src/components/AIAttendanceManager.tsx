import { useState, useEffect } from 'react';
import { Brain, Camera, MapPin, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface AttendanceAnalysis {
  isWorkingHours: boolean;
  location: string;
  confidence: number;
  suggestions: string[];
  anomalies: string[];
}

interface FaceVerificationResult {
  verified: boolean;
  confidence: number;
  message: string;
  isFirstRegistration: boolean;
  reason?: string;
  matchedFeatures?: string[];
  differences?: string[];
}

const AIAttendanceManager = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isVerifyingFace, setIsVerifyingFace] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<GeolocationPosition | null>(null);
  const [faceImageData, setFaceImageData] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AttendanceAnalysis | null>(null);
  const [faceVerificationResult, setFaceVerificationResult] = useState<FaceVerificationResult | null>(null);
  const [notes, setNotes] = useState('');
  const { user } = useAuth();

  useEffect(() => {
    // Get current location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => setCurrentLocation(position),
        (error) => console.log('Location access denied:', error)
      );
    }
  }, []);

  const captureImage = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: 640, height: 480 } 
      });
      
      const video = document.createElement('video');
      video.srcObject = stream;
      video.play();

      // Wait for video to load
      await new Promise((resolve) => {
        video.onloadedmetadata = resolve;
      });

      // Create canvas and capture frame
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0);
      
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      setFaceImageData(imageData);
      setFaceVerificationResult(null); // Reset verification when new photo is taken
      
      // Stop camera
      stream.getTracks().forEach(track => track.stop());
      
      toast({
        title: 'Photo Captured',
        description: 'Now click "Verify Face" button for AI verification.',
      });
    } catch (error) {
      console.error('Camera access error:', error);
      toast({
        title: 'Camera Error',
        description: 'Unable to access camera. Please allow camera permissions.',
        variant: 'destructive',
      });
    }
  };

  const verifyFace = async () => {
    if (!user || !faceImageData) {
      toast({
        title: 'Missing Information',
        description: 'Please capture your photo first.',
        variant: 'destructive',
      });
      return;
    }

    setIsVerifyingFace(true);

    try {
      // Get employee ID
      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!employee?.id) {
        throw new Error('Employee information not found.');
      }

      // Call face verification edge function
      const { data, error } = await supabase.functions.invoke('ai-face-verification', {
        body: {
          employeeId: employee.id,
          currentFaceImage: faceImageData,
        }
      });

      if (error) throw error;

      setFaceVerificationResult(data);
      
      if (data.verified) {
        toast({
          title: 'Face Verified!',
          description: data.message,
        });
      } else {
        toast({
          title: 'Face Not Matched',
          description: data.message,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      console.error('Face verification error:', error);
      toast({
        title: 'Verification Error',
        description: error.message || 'Face verification failed. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsVerifyingFace(false);
    }
  };

  const analyzeAttendance = async () => {
    if (!user || !currentLocation) {
      toast({
        title: 'Missing Information',
        description: 'Location access is required for AI attendance analysis.',
        variant: 'destructive',
      });
      return;
    }

    setIsAnalyzing(true);

    try {
      const { data, error } = await supabase.functions.invoke('ai-attendance-analysis', {
        body: {
          location: {
            latitude: currentLocation.coords.latitude,
            longitude: currentLocation.coords.longitude,
          },
          faceImage: faceImageData,
          timestamp: new Date().toISOString(),
          notes: notes,
        }
      });

      if (error) throw error;

      setAnalysisResult(data.analysis);
      
      toast({
        title: 'Analysis Complete',
        description: 'AI attendance analysis completed successfully.',
      });
    } catch (error: any) {
      console.error('AI Analysis Error:', error);
      
      let errorMessage = "AI analysis temporarily unavailable. Please proceed with manual check-in/out.";
      
      // Check if it's an OpenAI quota error
      if (error.message?.includes('quota') || error.message?.includes('insufficient_quota')) {
        errorMessage = "AI service quota exceeded. Manual attendance recording is available.";
      }
      
      // Set a basic fallback analysis result so user can still check in/out
      setAnalysisResult({
        isWorkingHours: true,
        location: 'Location captured',
        confidence: 0,
        suggestions: ['AI analysis unavailable - manual verification recommended'],
        anomalies: [],
      });
      
      toast({
        title: "AI Analysis Unavailable",
        description: errorMessage,
        variant: "default"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const recordAttendance = async (type: 'check_in' | 'check_out') => {
    if (!user) return;

    // Check face verification
    if (!faceVerificationResult?.verified) {
      toast({
        title: 'Verification Required',
        description: 'Please verify your face first.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.company_id) {
        toast({
          title: 'Error',
          description: 'Company information not found.',
          variant: 'destructive',
        });
        return;
      }

      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!employee?.id) {
        toast({
          title: 'Error',
          description: 'Employee information not found.',
          variant: 'destructive',
        });
        return;
      }

      const attendanceData = {
        type,
        employee_id: employee.id,
        company_id: profile.company_id,
        location: currentLocation ? 
          `${currentLocation.coords.latitude},${currentLocation.coords.longitude}` : 'Unknown',
        notes: notes || (analysisResult ? `AI Analysis: ${analysisResult.confidence}% confidence` : ''),
        face_image_url: faceImageData,
        ip_address: await fetch('https://api.ipify.org?format=json')
          .then(res => res.json())
          .then(data => data.ip)
          .catch(() => 'Unknown'),
      };

      const { error } = await supabase
        .from('attendance_logs')
        .insert(attendanceData);

      if (error) throw error;

      toast({
        title: 'Success',
        description: `${type === 'check_in' ? 'Check-in' : 'Check-out'} recorded successfully.`,
      });

      // Reset form
      setFaceImageData(null);
      setAnalysisResult(null);
      setFaceVerificationResult(null);
      setNotes('');
    } catch (error: any) {
      console.error('Attendance recording error:', error);
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Brain className="h-6 w-6 text-primary" />
            AI Attendance Manager
          </h2>
          <p className="text-muted-foreground">
            Advanced AI-powered attendance tracking with facial recognition and location verification
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Capture & Analysis Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Biometric Capture
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Face Capture */}
            <div>
              <Label>Face Verification</Label>
              <div className="mt-2 space-y-3">
                {faceImageData ? (
                  <div className="space-y-2">
                    <img 
                      src={faceImageData} 
                      alt="Captured face" 
                      className="w-full max-w-xs rounded-lg border"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" onClick={captureImage} className="w-full">
                        Retake Photo
                      </Button>
                      <Button 
                        onClick={verifyFace} 
                        disabled={isVerifyingFace || faceVerificationResult?.verified}
                        className="w-full"
                      >
                        {isVerifyingFace ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                            Verifying...
                          </>
                        ) : faceVerificationResult?.verified ? (
                          <>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Verified ✓
                          </>
                        ) : (
                          <>
                            <Brain className="mr-2 h-4 w-4" />
                            Verify Face
                          </>
                        )}
                      </Button>
                    </div>
                    
                    {/* Face Verification Result */}
                    {faceVerificationResult && (
                      <div className={`p-3 rounded-lg border ${
                        faceVerificationResult.verified 
                          ? 'bg-green-50 border-green-200' 
                          : 'bg-red-50 border-red-200'
                      }`}>
                        <div className="flex items-center gap-2 mb-2">
                          {faceVerificationResult.verified ? (
                            <CheckCircle className="h-5 w-5 text-green-600" />
                          ) : (
                            <XCircle className="h-5 w-5 text-red-600" />
                          )}
                          <span className={`font-semibold ${
                            faceVerificationResult.verified ? 'text-green-800' : 'text-red-800'
                          }`}>
                            {faceVerificationResult.message}
                          </span>
                        </div>
                        <div className="text-sm space-y-1">
                          <div className={faceVerificationResult.verified ? 'text-green-700' : 'text-red-700'}>
                            Confidence: {faceVerificationResult.confidence}%
                          </div>
                          {faceVerificationResult.reason && (
                            <div className={faceVerificationResult.verified ? 'text-green-600' : 'text-red-600'}>
                              {faceVerificationResult.reason}
                            </div>
                          )}
                          {faceVerificationResult.isFirstRegistration && (
                            <div className="text-blue-700 font-medium mt-2">
                              ✓ This is your first registration. Your face has been successfully linked to your account.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <Button onClick={captureImage} className="w-full">
                    <Camera className="mr-2 h-4 w-4" />
                    Capture Face Photo
                  </Button>
                )}
              </div>
            </div>

            {/* Location Display */}
            <div>
              <Label className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Current Location
              </Label>
              <div className="mt-2 p-3 bg-muted rounded-lg text-sm">
                {currentLocation ? (
                  <div>
                    <div>Lat: {currentLocation.coords.latitude.toFixed(6)}</div>
                    <div>Lng: {currentLocation.coords.longitude.toFixed(6)}</div>
                    <div>Accuracy: ±{Math.round(currentLocation.coords.accuracy)}m</div>
                  </div>
                ) : (
                  <span className="text-muted-foreground">Location not available</span>
                )}
              </div>
            </div>

            {/* Notes */}
            <div>
              <Label htmlFor="notes">Additional Notes</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any additional context for this attendance record..."
                rows={3}
              />
            </div>

            {/* AI Analysis Button */}
            <Button 
              onClick={analyzeAttendance} 
              disabled={isAnalyzing || !currentLocation}
              className="w-full"
              variant="secondary"
            >
              {isAnalyzing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                  Analyzing...
                </>
              ) : (
                <>
                  <Brain className="mr-2 h-4 w-4" />
                  Run AI Analysis
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Analysis Results & Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              AI Analysis & Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {analysisResult ? (
              <div className="space-y-4">
                {/* Working Hours Status */}
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted">
                  <span className="text-sm font-medium">Working Hours</span>
                  <Badge variant={analysisResult.isWorkingHours ? 'default' : 'secondary'}>
                    {analysisResult.isWorkingHours ? 'Valid' : 'Outside Hours'}
                  </Badge>
                </div>

                {/* Confidence Score */}
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted">
                  <span className="text-sm font-medium">Confidence</span>
                  <Badge variant={analysisResult.confidence > 80 ? 'default' : 'destructive'}>
                    {analysisResult.confidence}%
                  </Badge>
                </div>

                {/* Location */}
                <div className="p-3 rounded-lg bg-muted">
                  <span className="text-sm font-medium">Detected Location</span>
                  <p className="text-sm text-muted-foreground mt-1">{analysisResult.location}</p>
                </div>

                {/* Suggestions */}
                {analysisResult.suggestions.length > 0 && (
                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
                    <span className="text-sm font-medium text-blue-800">AI Suggestions</span>
                    <ul className="mt-1 space-y-1">
                      {analysisResult.suggestions.map((suggestion, index) => (
                        <li key={index} className="text-sm text-blue-700">• {suggestion}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Anomalies */}
                {analysisResult.anomalies.length > 0 && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                    <span className="text-sm font-medium text-red-800">Anomalies Detected</span>
                    <ul className="mt-1 space-y-1">
                      {analysisResult.anomalies.map((anomaly, index) => (
                        <li key={index} className="text-sm text-red-700">• {anomaly}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Run AI analysis to get intelligent attendance insights</p>
              </div>
            )}

            {/* Attendance Actions */}
            <div className="grid grid-cols-2 gap-3 pt-4 border-t">
              <Button 
                onClick={() => recordAttendance('check_in')}
                disabled={!faceImageData || !faceVerificationResult?.verified}
                className="flex-1"
              >
                <CheckCircle className="mr-2 h-4 w-4" />
                Check In
              </Button>
              <Button 
                onClick={() => recordAttendance('check_out')}
                disabled={!faceImageData || !faceVerificationResult?.verified}
                variant="outline"
                className="flex-1"
              >
                <XCircle className="mr-2 h-4 w-4" />
                Check Out
              </Button>
            </div>
            
            {!faceVerificationResult?.verified && faceImageData && (
              <div className="text-sm text-muted-foreground text-center pt-2">
                ⚠️ Please verify your face before recording attendance
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Current Time Display */}
      <Card>
        <CardContent className="flex items-center justify-center py-6">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Clock className="h-5 w-5 text-primary" />
              <span className="text-lg font-semibold">Current Time</span>
            </div>
            <div className="text-3xl font-mono font-bold text-primary">
              {new Date().toLocaleTimeString()}
            </div>
            <div className="text-sm text-muted-foreground">
              {new Date().toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AIAttendanceManager;