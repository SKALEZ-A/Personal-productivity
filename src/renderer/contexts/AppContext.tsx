import React, { createContext, useContext, ReactNode } from 'react';

interface AppData {
  tasks: any[];
  habits: any[];
  goals: any[];
  notes: any[];
  projects: any[];
  calendarEvents: any[];
  timeSessions: any[];
  focusSessions: any[];
}

interface AppContextType {
  appData: AppData;
  loadAppData: () => Promise<void>;
  addNotification: (notification: any) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

interface AppProviderProps {
  value: AppContextType;
  children: ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ value, children }) => {
  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
};
