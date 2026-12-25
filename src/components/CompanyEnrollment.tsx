import { useState } from 'react';
import { Building2, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface Company {
  id: string;
  name: string;
  email: string;
}

interface CompanyEnrollmentProps {
  onEnrollmentComplete: () => void;
}

const CompanyEnrollment = ({ onEnrollmentComplete }: CompanyEnrollmentProps) => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  const searchCompanies = async () => {
    if (!searchTerm.trim()) {
      toast({
        title: 'Error',
        description: 'Please enter a company name to search.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('companies')
        .select('id, name, email')
        .ilike('name', `%${searchTerm}%`)
        .limit(10);

      if (error) throw error;

      setCompanies(data || []);
      
      if (data?.length === 0) {
        toast({
          title: 'No results',
          description: 'No companies found with that name. Please try a different search.',
        });
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to search companies. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const enrollInCompany = async (companyId: string, companyName: string) => {
    if (!user) return;

    setEnrolling(true);
    try {
      const { data, error } = await supabase.rpc('enroll_in_company', {
        p_company_id: companyId
      });

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `You have successfully enrolled in ${companyName}.`,
      });

      onEnrollmentComplete();
    } catch (error: any) {
      console.error('Enrollment error:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to enroll in company. Please try again or contact support.',
        variant: 'destructive',
      });
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Building2 className="h-6 w-6" />
          <span>Company Enrollment</span>
        </CardTitle>
        <CardDescription>
          Search for your company and request to join. Your HR admin will need to approve your request.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="company-search">Company Name</Label>
            <div className="flex space-x-2">
              <Input
                id="company-search"
                placeholder="Enter company name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchCompanies()}
              />
              <Button onClick={searchCompanies} disabled={loading}>
                <Search className="h-4 w-4 mr-2" />
                Search
              </Button>
            </div>
          </div>

          {companies.length > 0 && (
            <div className="space-y-2">
              <Label>Search Results</Label>
              <div className="space-y-2">
                {companies.map((company) => (
                  <Card key={company.id} className="p-4 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{company.name}</h3>
                        <p className="text-sm text-muted-foreground">{company.email}</p>
                      </div>
                      <Button
                        onClick={() => enrollInCompany(company.id, company.name)}
                        disabled={enrolling}
                        size="sm"
                      >
                        {enrolling ? 'Enrolling...' : 'Enroll'}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t pt-4">
          <h3 className="font-semibold mb-2">Can't find your company?</h3>
          <p className="text-sm text-muted-foreground">
            Contact your HR department to ensure your company is registered in the system. 
            They may need to create an account first.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default CompanyEnrollment;
