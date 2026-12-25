import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import "https://deno.land/x/xhr@0.1.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { location, faceImage, timestamp, notes } = await req.json();
    console.log('AI Attendance analysis request:', { location, timestamp, notes });

    if (!location || !timestamp) {
      throw new Error('Location and timestamp are required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('Lovable API key not configured');
    }

    // Current time analysis
    const now = new Date(timestamp);
    const hour = now.getHours();
    const isWorkingHours = hour >= 8 && hour <= 18; // 8 AM to 6 PM
    const dayOfWeek = now.getDay();
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;

    // Prepare analysis prompt
    const analysisPrompt = `Analyze this attendance record for an HR system:

    Timestamp: ${timestamp}
    Location: ${location.latitude}, ${location.longitude}
    Day of week: ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek]}
    Hour: ${hour}:${now.getMinutes().toString().padStart(2, '0')}
    Notes: ${notes || 'None'}
    ${faceImage ? 'Face image: Provided' : 'Face image: Not provided'}

    Provide analysis on:
    1. Is this during normal working hours? (8 AM - 6 PM, Monday-Friday)
    2. Any location anomalies or suggestions?
    3. Overall confidence in this attendance record (0-100%)
    4. Any red flags or unusual patterns?
    5. Recommendations for HR management

    Respond in JSON format with:
    - isWorkingHours: boolean
    - location: string (description of location)
    - confidence: number (0-100)
    - suggestions: array of strings
    - anomalies: array of strings`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: 'You are an AI HR analyst specializing in attendance monitoring and workforce analytics. Always respond with valid JSON only, no markdown or other text.' },
          { role: 'user', content: analysisPrompt }
        ],
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Lovable AI Gateway error:', error);
      
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.');
      }
      if (response.status === 402) {
        throw new Error('AI service credits exhausted. Please contact administrator.');
      }
      
      throw new Error(error.error?.message || 'Failed to get AI analysis');
    }

    const data = await response.json();
    let aiAnalysis;
    
    try {
      const content = data.choices[0].message.content;
      // Extract JSON from response (may be wrapped in markdown code blocks)
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        aiAnalysis = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      // Fallback analysis
      aiAnalysis = {
        isWorkingHours: isWorkingHours && isWeekday,
        location: `Coordinates: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`,
        confidence: faceImage ? 85 : 60,
        suggestions: [
          isWorkingHours ? 'Attendance recorded during working hours' : 'Consider verifying out-of-hours attendance',
          faceImage ? 'Biometric verification provided' : 'Recommend face photo for security'
        ],
        anomalies: !isWeekday ? ['Weekend attendance detected'] : []
      };
    }

    // Enhanced analysis with additional checks
    const enhancedAnalysis = {
      ...aiAnalysis,
      confidence: Math.min(100, Math.max(0, aiAnalysis.confidence || 75)),
      suggestions: aiAnalysis.suggestions || [],
      anomalies: aiAnalysis.anomalies || []
    };

    // Add additional anomaly checks
    if (!isWeekday) {
      enhancedAnalysis.anomalies.push('Weekend attendance - verify if authorized');
    }
    if (hour < 6 || hour > 22) {
      enhancedAnalysis.anomalies.push('Unusual hour - outside typical work schedule');
    }
    if (!faceImage) {
      enhancedAnalysis.suggestions.push('Recommend biometric verification for enhanced security');
    }

    console.log('AI Attendance analysis result:', enhancedAnalysis);

    return new Response(JSON.stringify({ analysis: enhancedAnalysis }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in AI Attendance Analysis:', error);
    return new Response(JSON.stringify({ 
      error: error.message,
      analysis: {
        isWorkingHours: false,
        location: 'Analysis failed',
        confidence: 0,
        suggestions: ['Manual review required'],
        anomalies: ['AI analysis error - manual verification needed']
      }
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
