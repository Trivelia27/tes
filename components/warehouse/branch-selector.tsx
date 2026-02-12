'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Branch } from '@/lib/warehouse/types';

interface BranchSelectorProps {
  onBranchSelect: (branchId: string) => void;
  value?: string;
}

export function BranchSelector({ onBranchSelect, value }: BranchSelectorProps) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('branches')
          .select('*')
          .order('name');

        if (error) throw error;
        setBranches(data || []);
      } catch (error) {
        console.error('[v0] Error fetching branches:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchBranches();
  }, []);

  return (
    <div className="w-full max-w-xs">
      <label className="text-sm font-medium mb-2 block">Select Branch</label>
      <Select value={value} onValueChange={onBranchSelect} disabled={loading}>
        <SelectTrigger>
          <SelectValue placeholder={loading ? 'Loading branches...' : 'Choose a branch'} />
        </SelectTrigger>
        <SelectContent>
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.name} - {branch.location}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
