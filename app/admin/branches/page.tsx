'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AlertCircle, Plus, Trash2, Edit2 } from 'lucide-react';
import type { Branch } from '@/lib/warehouse/types';

export default function BranchManagement() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newBranch, setNewBranch] = useState({ name: '', location: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      const supabase = createClient();
      const { data, error: err } = await supabase
        .from('branches')
        .select('*')
        .order('name');

      if (err) throw err;
      setBranches(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch branches');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranch.name || !newBranch.location) {
      setError('Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error: err } = await supabase
        .from('branches')
        .insert({
          name: newBranch.name,
          location: newBranch.location,
        })
        .select()
        .single();

      if (err) throw err;

      setBranches([...branches, data]);
      setNewBranch({ name: '', location: '' });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create branch');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBranch = async (id: string) => {
    if (!confirm('Are you sure you want to delete this branch?')) return;

    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from('branches')
        .delete()
        .eq('id', id);

      if (err) throw err;

      setBranches(branches.filter((b) => b.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete branch');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Branch Management</h1>
          <p className="text-gray-600 mt-2">Manage warehouse branches and locations</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Create Branch Form */}
        <Card className="p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4 flex gap-2">
            <Plus className="w-5 h-5" />
            Add New Branch
          </h2>

          <form onSubmit={handleCreateBranch} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium block mb-1">Branch Name</label>
                <Input
                  placeholder="Jakarta Warehouse"
                  value={newBranch.name}
                  onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium block mb-1">Location</label>
                <Input
                  placeholder="Jl. Sudirman No. 123"
                  value={newBranch.location}
                  onChange={(e) => setNewBranch({ ...newBranch, location: e.target.value })}
                  required
                />
              </div>
            </div>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Add Branch'}
            </Button>
          </form>
        </Card>

        {/* Branches List */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Existing Branches</h2>

          {branches.length === 0 ? (
            <p className="text-gray-500">No branches yet. Create one above.</p>
          ) : (
            <div className="space-y-3">
              {branches.map((branch) => (
                <div
                  key={branch.id}
                  className="border rounded-lg p-4 hover:bg-gray-50 transition-colors flex justify-between items-start"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{branch.name}</p>
                    <p className="text-sm text-gray-600">{branch.location}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Created: {new Date(branch.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteBranch(branch.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                    title="Delete branch"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
