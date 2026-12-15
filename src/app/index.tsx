import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';

export default function Index() {
  const { role } = useAuth();

  if (role === 'client') return <Redirect href="/client" />;
  if (role === 'mandor') return <Redirect href="/mandor" />;
  return <Redirect href="/auth" />;
}
