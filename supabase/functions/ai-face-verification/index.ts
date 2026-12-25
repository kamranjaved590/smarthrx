import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { employeeId, currentFaceImage } = await req.json();
    console.log('Face verification request for employee:', employeeId);

    if (!employeeId || !currentFaceImage) {
      throw new Error('Employee ID and face image are required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('Lovable API key not configured');
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch employee's reference face
    const { data: employee, error: employeeError } = await supabase
      .from('employees')
      .select('reference_face_url')
      .eq('id', employeeId)
      .single();

    if (employeeError) {
      console.error('Error fetching employee:', employeeError);
      throw new Error('Employee not found');
    }

    // If no reference face exists, register this as the reference face
    if (!employee.reference_face_url) {
      const { error: updateError } = await supabase
        .from('employees')
        .update({ reference_face_url: currentFaceImage })
        .eq('id', employeeId);

      if (updateError) {
        console.error('Error registering reference face:', updateError);
        throw new Error('Failed to register face');
      }

      console.log('Reference face registered for employee:', employeeId);
      return new Response(JSON.stringify({
        verified: true,
        isFirstRegistration: true,
        confidence: 100,
        message: 'Face successfully registered! You can now record your attendance.'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Compare faces using Lovable AI Gateway (Gemini Vision)
    console.log('Comparing faces for verification...');
    
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: `You are a STRICT biometric face verification security system. Your job is to PREVENT unauthorized access by ensuring ONLY the same person can verify.

CRITICAL RULES:
- You MUST reject different people - this is a security system to prevent attendance fraud
- Two different people should NEVER get verified=true, even if they look similar
- Focus on: face shape, eye distance, nose structure, jawline, unique identifying marks
- Ignore: lighting differences, expressions, angles, image quality
- If there is ANY doubt about identity, set verified=false
- Confidence below 90 should ALWAYS mean verified=false
- Be EXTREMELY strict - false rejection is better than false acceptance`
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `SECURITY VERIFICATION: Compare Image 1 (registered reference face) with Image 2 (current verification attempt).

Are these the EXACT SAME PERSON? This is for attendance fraud prevention.

Return JSON:
{
  "verified": boolean (true ONLY if 100% certain same person, confidence >= 90),
  "confidence": number (0-100, be very strict),
  "reason": "brief explanation",
  "matchedFeatures": ["list of matched features"],
  "differences": ["list of differences - if ANY significant facial structure difference, person is different"]
}

IMPORTANT: If faces belong to different people, verified MUST be false regardless of similarities.`
              },
              {
                type: 'image_url',
                image_url: {
                  url: employee.reference_face_url
                }
              },
              {
                type: 'image_url',
                image_url: {
                  url: currentFaceImage
                }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('AI Gateway error:', error);
      
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.');
      }
      if (response.status === 402) {
        throw new Error('AI service credits exhausted. Please contact administrator.');
      }
      
      throw new Error(error.error?.message || 'Failed to verify face');
    }

    const data = await response.json();
    let verificationResult;
    
    try {
      const content = data.choices[0].message.content;
      console.log('Raw AI response:', content);
      
      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        verificationResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      // Fallback - deny access if we can't parse
      verificationResult = {
        verified: false,
        confidence: 0,
        reason: 'Unable to verify face - please try again',
        matchedFeatures: [],
        differences: ['Verification error']
      };
    }

    // STRICT ENFORCEMENT: Override AI decision if confidence is below threshold
    const CONFIDENCE_THRESHOLD = 90;
    if (verificationResult.confidence < CONFIDENCE_THRESHOLD) {
      verificationResult.verified = false;
      verificationResult.reason = verificationResult.reason || 'Face does not match the registered employee';
    }

    // Add message based on verification result
    const message = verificationResult.verified 
      ? 'Face verified successfully! You can record your attendance.'
      : 'Sorry, your face is not recognized. Please ensure you are using the correct account.';

    console.log('Face verification result:', verificationResult);

    return new Response(JSON.stringify({
      ...verificationResult,
      isFirstRegistration: false,
      message
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in face verification:', error);
    return new Response(JSON.stringify({
      error: error.message,
      verified: false,
      confidence: 0,
      message: 'Verification error - please try again',
      reason: 'Verification system error'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
