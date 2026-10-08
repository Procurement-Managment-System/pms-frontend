import DashboardLayout from "./components/layout/dashboardLayout";

function App() {
  return (
    <DashboardLayout>
      <div className="p-8">
        <h1 className="text-3xl font-bold text-[#062d63]">
          System Dashboard
        </h1>

        <p className="mt-2 text-slate-500">
          GreenHill Schools Procurement Management System
        </p>
      </div>
    </DashboardLayout>
  );
}

export default App;
