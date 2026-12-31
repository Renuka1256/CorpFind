import React, { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import Fuse from "fuse.js";
import "./App.css";

function App() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedState, setSelectedState] = useState("All States");
  const [selectedStatus, setSelectedStatus] = useState("All Statuses");
  const [suggestions, setSuggestions] = useState([]);
  const [activeSection, setActiveSection] = useState("Overview");
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [previousSection, setPreviousSection] = useState("Company Search");

  // Saved companies
  const [savedCompanies, setSavedCompanies] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("corpfind-saved-companies")
      ) || [];
    } catch {
      return [];
    }
  });

  // Independent Analytics filters
  const [analyticsState, setAnalyticsState] = useState("All States");
  const [analyticsStatus, setAnalyticsStatus] = useState("All Statuses");

  // Keep saved companies after browser refresh
  useEffect(() => {
    localStorage.setItem(
      "corpfind-saved-companies",
      JSON.stringify(savedCompanies)
    );
  }, [savedCompanies]);

  // Load company data from CSV
  useEffect(() => {
    Papa.parse("/companies.csv", {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const cleanedData = results.data.filter(
          (company) => company.name || company.company_number
        );

        setCompanies(cleanedData);
        setLoading(false);
      },
      error: () => {
        setError("Unable to load companies.csv. Please check the file.");
        setLoading(false);
      },
    });
  }, []);

  // Classify company status
  const getStatusType = (status) => {
    const value = String(status || "").trim().toLowerCase();

    if (!value) return "other";

    if (
      value.includes("inactive") ||
      value.includes("strike") ||
      value.includes("dissolv") ||
      value.includes("liquidat") ||
      value.includes("dormant") ||
      value.includes("removed") ||
      value.includes("cancel") ||
      value.includes("closed")
    ) {
      return "inactive";
    }

    if (value.includes("active")) {
      return "active";
    }

    return "other";
  };

  // Fuzzy search engine
  const fuse = useMemo(() => {
    return new Fuse(companies, {
      keys: ["name", "old_name", "company_number"],
      threshold: 0.35,
      includeScore: true,
    });
  }, [companies]);

  // Unique states
  const states = useMemo(() => {
    return [
      "All States",
      ...new Set(
        companies
          .map((company) => company.state)
          .filter(Boolean)
          .sort()
      ),
    ];
  }, [companies]);

  // Unique statuses
  const statuses = useMemo(() => {
    return [
      "All Statuses",
      ...new Set(
        companies
          .map((company) => company.status)
          .filter(Boolean)
          .sort()
      ),
    ];
  }, [companies]);

  // Search and filter companies
  const filteredCompanies = useMemo(() => {
    let results = companies;

    if (searchQuery.trim()) {
      results = fuse.search(searchQuery).map((result) => result.item);
    }

    if (selectedState !== "All States") {
      results = results.filter(
        (company) => company.state === selectedState
      );
    }

    if (selectedStatus !== "All Statuses") {
      results = results.filter(
        (company) => company.status === selectedStatus
      );
    }

    return results;
  }, [
    companies,
    fuse,
    searchQuery,
    selectedState,
    selectedStatus,
  ]);

  // Original overview statistics
  const stateStats = useMemo(() => {
    const counts = {};

    companies.forEach((company) => {
      const state = company.state || "Not specified";
      counts[state] = (counts[state] || 0) + 1;
    });

    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [companies]);

  const statusStats = useMemo(() => {
    const counts = {};

    companies.forEach((company) => {
      const status = company.status || "Not specified";
      counts[status] = (counts[status] || 0) + 1;
    });

    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [companies]);

  const totalStates = new Set(
    companies.map((company) => company.state).filter(Boolean)
  ).size;

  const totalStatuses = new Set(
    companies.map((company) => company.status).filter(Boolean)
  ).size;

  // Analytics dataset with its own filters
  const analyticsCompanies = useMemo(() => {
    return companies.filter((company) => {
      const matchesState =
        analyticsState === "All States" ||
        company.state === analyticsState;

      const matchesStatus =
        analyticsStatus === "All Statuses" ||
        company.status === analyticsStatus;

      return matchesState && matchesStatus;
    });
  }, [companies, analyticsState, analyticsStatus]);

  // Analytics KPI calculations
  const analyticsTotal = analyticsCompanies.length;

  const activeCount = analyticsCompanies.filter(
    (company) => getStatusType(company.status) === "active"
  ).length;

  const inactiveCount = analyticsCompanies.filter(
    (company) => getStatusType(company.status) === "inactive"
  ).length;

  const otherCount = analyticsCompanies.filter(
    (company) => getStatusType(company.status) === "other"
  ).length;

  const activePercentage = analyticsTotal
    ? (activeCount / analyticsTotal) * 100
    : 0;

  const nonActiveCount = analyticsTotal - activeCount;

  // Analytics state distribution
  const analyticsStateStats = useMemo(() => {
    const counts = {};

    analyticsCompanies.forEach((company) => {
      const state = company.state || "Not specified";
      counts[state] = (counts[state] || 0) + 1;
    });

    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [analyticsCompanies]);

  // Analytics status distribution
  const analyticsStatusStats = useMemo(() => {
    const counts = {};

    analyticsCompanies.forEach((company) => {
      const status = company.status || "Not specified";
      counts[status] = (counts[status] || 0) + 1;
    });

    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [analyticsCompanies]);

  // State-wise active and inactive breakdown
  const stateBreakdown = useMemo(() => {
    const result = {};

    analyticsCompanies.forEach((company) => {
      const state = company.state || "Not specified";

      if (!result[state]) {
        result[state] = {
          total: 0,
          active: 0,
          inactive: 0,
          other: 0,
        };
      }

      result[state].total++;

      const type = getStatusType(company.status);
      result[state][type]++;
    });

    return Object.entries(result)
      .map(([state, data]) => ({
        state,
        ...data,
        activePercentage: data.total
          ? (data.active / data.total) * 100
          : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [analyticsCompanies]);

  // Smart insights
  const topState = analyticsStateStats[0];
  const topStatus = analyticsStatusStats[0];

  // Autocomplete suggestions
  const handleSearchChange = (value) => {
    setSearchQuery(value);

    if (value.trim().length > 1) {
      const matches = fuse.search(value).slice(0, 5);
      setSuggestions(matches.map((result) => result.item));
    } else {
      setSuggestions([]);
    }
  };

  const chooseSuggestion = (company) => {
    setSearchQuery(company.name || company.company_number || "");
    setSuggestions([]);
  };

  // Open company profile
  const openCompany = (company) => {
    setPreviousSection(activeSection);
    setSelectedCompany(company);
  };

  const goBack = () => {
    setSelectedCompany(null);
    setActiveSection(previousSection);
  };

  // Highlight matching search text
  const highlightText = (text) => {
    if (!text) return "—";

    const value = String(text);
    const query = searchQuery.trim();

    if (!query) return value;

    const index = value.toLowerCase().indexOf(query.toLowerCase());

    if (index === -1) return value;

    return (
      <>
        {value.slice(0, index)}
        <mark>{value.slice(index, index + query.length)}</mark>
        {value.slice(index + query.length)}
      </>
    );
  };

  // Export filtered company records as CSV
  const handleExport = () => {
    if (filteredCompanies.length === 0) {
      alert("There are no company records to export.");
      return;
    }

    const headers = [
      "name",
      "old_name",
      "company_number",
      "state",
      "status",
    ];

    const escapeCSV = (value) => {
      const text = String(value ?? "");
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csvContent = [
      headers.join(","),
      ...filteredCompanies.map((company) =>
        headers.map((header) => escapeCSV(company[header])).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "corpfind-companies.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const menuItems = [
    { name: "Overview", icon: "▦" },
    { name: "Analytics", icon: "▥" },
    { name: "Company Search", icon: "⌕" },
    { name: "Company Records", icon: "▤" },
    { name: "Saved Companies", icon: "★" },
    { name: "Export Data", icon: "⇩" },
    { name: "Settings", icon: "⚙" },
  ];

  // Company cards
  const renderCompanyCards = () => {
    if (filteredCompanies.length === 0) {
      return (
        <div className="empty-state">
          <div className="empty-icon">⌕</div>
          <h3>No companies found</h3>
          <p>Try changing your search or filters.</p>
        </div>
      );
    }

    return (
      <div className="company-grid">
        {filteredCompanies.map((company, index) => (
          <div
            className="company-card"
            key={company.company_number || `${company.name}-${index}`}
            onClick={() => openCompany(company)}
          >
            <div className="company-card-top">
              <div className="company-avatar">
                {(company.name || "C").charAt(0).toUpperCase()}
              </div>

              <div className="card-actions">
                <span className="status-badge">
                  {company.status || "Not specified"}
                </span>

                <button
                  className="save-button"
                  onClick={(event) => {
                    event.stopPropagation();

                    const isSaved = savedCompanies.some(
                      (saved) =>
                        saved.company_number === company.company_number
                    );

                    if (isSaved) {
                      setSavedCompanies((prev) =>
                        prev.filter(
                          (saved) =>
                            saved.company_number !== company.company_number
                        )
                      );
                    } else {
                      setSavedCompanies((prev) => [...prev, company]);
                    }
                  }}
                >
                  {savedCompanies.some(
                    (saved) =>
                      saved.company_number === company.company_number
                  )
                    ? "★ Saved"
                    : "☆ Save"}
                </button>
              </div>
            </div>

            <h3>{highlightText(company.name)}</h3>

            {company.old_name && (
              <p className="old-name">
                Former name: {company.old_name}
              </p>
            )}

            <div className="company-details">
              <p>
                <span>Company number</span>
                <strong>{company.company_number || "—"}</strong>
              </p>

              <p>
                <span>State</span>
                <strong>{company.state || "—"}</strong>
              </p>
            </div>

            <div className="view-company">
              View company details <span>→</span>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Overview
  const renderOverview = () => (
    <>
      <div className="welcome-section">
        <div>
          <h2>Welcome to CorpFind</h2>
          <p>
            Your company discovery platform. Explore and manage
            company information in one place.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={() => setActiveSection("Company Search")}
        >
          Search Companies →
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon purple">▤</div>
          <p>Total Companies</p>
          <h2>{companies.length.toLocaleString()}</h2>
          <span>Companies in your dataset</span>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">⌖</div>
          <p>States Covered</p>
          <h2>{totalStates}</h2>
          <span>Unique states in the dataset</span>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">✓</div>
          <p>Status Categories</p>
          <h2>{totalStatuses}</h2>
          <span>Different company statuses</span>
        </div>
      </div>

      <div className="content-panel">
        <div className="panel-heading">
          <div>
            <h3>Company Distribution</h3>
            <p>Top states by number of companies</p>
          </div>

          <button
            className="text-button"
            onClick={() => setActiveSection("Analytics")}
          >
            View Analytics →
          </button>
        </div>

        <div className="mini-chart">
          {stateStats.slice(0, 5).map(([state, count]) => (
            <div className="bar-row" key={state}>
              <span className="bar-label">{state}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${(count / (stateStats[0]?.[1] || 1)) * 100}%`,
                  }}
                />
              </div>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
      </div>
    </>
  );

  // Upgraded Analytics Dashboard
  const renderAnalytics = () => (
    <div className="advanced-analytics">

      {/* Analytics heading and filters */}
      <div className="analytics-header">
        <div>
          <h2>Business Intelligence Overview</h2>
          <p>Explore company distribution, status and business trends.</p>
        </div>

        <div className="analytics-filters">
          <select
            value={analyticsStatus}
            onChange={(event) => setAnalyticsStatus(event.target.value)}
          >
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={analyticsState}
            onChange={(event) => setAnalyticsState(event.target.value)}
          >
            {states.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>

          <button
            className="analytics-reset"
            onClick={() => {
              setAnalyticsState("All States");
              setAnalyticsStatus("All Statuses");
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="analytics-kpi-grid">

        <div className="analytics-kpi-card total-kpi">
          <div className="analytics-kpi-icon">▤</div>
          <span>Total Companies</span>
          <h2>{analyticsTotal.toLocaleString()}</h2>
          <small>Records in current selection</small>
        </div>

        <div className="analytics-kpi-card active-kpi">
          <div className="analytics-kpi-icon">✓</div>
          <span>Active Companies</span>
          <h2>{activeCount.toLocaleString()}</h2>
          <small>Recognized active status</small>
        </div>

        <div className="analytics-kpi-card inactive-kpi">
          <div className="analytics-kpi-icon">×</div>
          <span>Inactive Companies</span>
          <h2>{inactiveCount.toLocaleString()}</h2>
          <small>Recognized inactive status</small>
        </div>

        <div className="analytics-kpi-card percentage-kpi">
          <div
            className="analytics-progress-circle"
            style={{
              background: `conic-gradient(#a78bfa ${activePercentage}%, #39334f ${activePercentage}% 100%)`,
            }}
          >
            <div className="analytics-progress-inner">
              {activePercentage.toFixed(1)}%
            </div>
          </div>

          <div>
            <span>Active Percentage</span>
            <h2>{activePercentage.toFixed(1)}%</h2>
            <small>Based on selected records</small>
          </div>
        </div>

      </div>

      {/* Charts section */}
      <div className="analytics-main-grid">

        {/* Status distribution */}
        <div className="content-panel analytics-panel">
          <div className="panel-heading">
            <div>
              <h3>Company Status Distribution</h3>
              <p>Breakdown of company records by status</p>
            </div>
          </div>

          {analyticsTotal === 0 ? (
            <p className="analytics-empty">No data available.</p>
          ) : (
            <>
              <div className="status-overview">
                <div
                  className="status-donut"
                  style={{
                    background: `conic-gradient(#a78bfa 0 ${activePercentage}%, #51466f ${activePercentage}% 100%)`,
                  }}
                >
                  <div className="status-donut-inner">
                    <strong>{analyticsTotal.toLocaleString()}</strong>
                    <span>Total</span>
                  </div>
                </div>

                <div className="status-legend">
                  <div>
                    <span className="legend-dot active-dot" />
                    <div>
                      <strong>Active</strong>
                      <p>{activeCount.toLocaleString()} records</p>
                    </div>
                  </div>

                  <div>
                    <span className="legend-dot inactive-dot" />
                    <div>
                      <strong>Non-active</strong>
                      <p>{nonActiveCount.toLocaleString()} records</p>
                    </div>
                  </div>

                  <div>
                    <span className="legend-dot other-dot" />
                    <div>
                      <strong>Other / unspecified</strong>
                      <p>{otherCount.toLocaleString()} records</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="status-list">
                {analyticsStatusStats.map(([status, count]) => (
                  <div className="status-list-row" key={status}>
                    <div className="status-list-label">
                      <span>{status}</span>
                      <strong>{count}</strong>
                    </div>

                    <div className="bar-track">
                      <div
                        className="bar-fill status-fill"
                        style={{
                          width: `${(count / analyticsTotal) * 100}%`,
                        }}
                      />
                    </div>

                    <small>
                      {((count / analyticsTotal) * 100).toFixed(1)}%
                    </small>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Top 10 states */}
        <div className="content-panel analytics-panel">
          <div className="panel-heading">
            <div>
              <h3>Top 10 States by Company Count</h3>
              <p>States ranked by number of company records</p>
            </div>
          </div>

          {analyticsStateStats.length === 0 ? (
            <p className="analytics-empty">No state data available.</p>
          ) : (
            <div className="top-states-list">
              {analyticsStateStats.slice(0, 10).map(([state, count], index) => (
                <div className="top-state-row" key={state}>
                  <span className="top-state-rank">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span className="top-state-name">{state}</span>

                  <div className="top-state-track">
                    <div
                      className="top-state-fill"
                      style={{
                        width: `${(count / analyticsStateStats[0][1]) * 100}%`,
                      }}
                    />
                  </div>

                  <strong>{count.toLocaleString()}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Insights and state table */}
      <div className="analytics-bottom-grid">

        {/* Smart insights */}
        <div className="content-panel analytics-panel insights-panel">
          <div className="panel-heading">
            <div>
              <h3>Key Insights</h3>
              <p>Automatically generated from your dataset</p>
            </div>
          </div>

          {analyticsTotal === 0 ? (
            <p className="analytics-empty">No insights available.</p>
          ) : (
            <div className="insights-list">

              {topState && (
                <div className="insight-item">
                  <span className="insight-icon">🏆</span>
                  <p>
                    <strong>{topState[0]}</strong> has the highest
                    number of companies, with{" "}
                    <strong>{topState[1].toLocaleString()}</strong> records.
                  </p>
                </div>
              )}

              <div className="insight-item">
                <span className="insight-icon">📈</span>
                <p>
                  <strong>{activePercentage.toFixed(1)}%</strong> of
                  companies in the current selection have an active status.
                </p>
              </div>

              {topStatus && (
                <div className="insight-item">
                  <span className="insight-icon">📊</span>
                  <p>
                    The most common company status is{" "}
                    <strong>{topStatus[0]}</strong>, with{" "}
                    <strong>{topStatus[1].toLocaleString()}</strong> records.
                  </p>
                </div>
              )}

              <div className="insight-item">
                <span className="insight-icon">🔍</span>
                <p>
                  Your current analytics selection contains{" "}
                  <strong>{analyticsTotal.toLocaleString()}</strong> records
                  across <strong>{analyticsStateStats.length}</strong> state
                  categories.
                </p>
              </div>

            </div>
          )}
        </div>

        {/* State-wise table */}
        <div className="content-panel analytics-panel state-table-panel">
          <div className="panel-heading">
            <div>
              <h3>State-wise Analytics</h3>
              <p>Active and inactive company breakdown by state</p>
            </div>
          </div>

          {stateBreakdown.length === 0 ? (
            <p className="analytics-empty">No state data available.</p>
          ) : (
            <div className="analytics-table-wrapper">
              <table className="analytics-table">
                <thead>
                  <tr>
                    <th>State</th>
                    <th>Total</th>
                    <th>Active</th>
                    <th>Inactive</th>
                    <th>Active %</th>
                  </tr>
                </thead>

                <tbody>
                  {stateBreakdown.slice(0, 10).map((item) => (
                    <tr key={item.state}>
                      <td>{item.state}</td>
                      <td>{item.total}</td>
                      <td>{item.active}</td>
                      <td>{item.inactive}</td>
                      <td>
                        <div className="table-percentage">
                          <span>{item.activePercentage.toFixed(1)}%</span>
                          <div className="table-progress">
                            <div
                              style={{
                                width: `${item.activePercentage}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>

      <div className="analytics-note">
        <strong>Note:</strong> Records with unrecognized or missing statuses
        are classified as Other / unspecified. Inactive totals include only
        statuses recognized as inactive.
      </div>

    </div>
  );

  // Company Search
  const renderSearch = () => (
    <>
      <div className="content-panel">
        <div className="panel-heading">
          <div>
            <h3>Find a Company</h3>
            <p>Search using company name or company number.</p>
          </div>
        </div>

        <div className="search-wrapper">
          <span className="search-icon">⌕</span>
          <input
            type="text"
            placeholder="Search company name or CIN..."
            value={searchQuery}
            onChange={(event) => handleSearchChange(event.target.value)}
          />

          {searchQuery && (
            <button
              className="clear-search"
              onClick={() => {
                setSearchQuery("");
                setSuggestions([]);
              }}
            >
              ×
            </button>
          )}

          {suggestions.length > 0 && (
            <div className="suggestions-list">
              {suggestions.map((company, index) => (
                <button
                  key={company.company_number || index}
                  onClick={() => chooseSuggestion(company)}
                >
                  <strong>{company.name}</strong>
                  <span>{company.company_number}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="filter-row">
          <select
            value={selectedState}
            onChange={(event) => setSelectedState(event.target.value)}
          >
            {states.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value)}
          >
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <button
            className="reset-button"
            onClick={() => {
              setSearchQuery("");
              setSelectedState("All States");
              setSelectedStatus("All Statuses");
              setSuggestions([]);
            }}
          >
            Reset Filters
          </button>
        </div>
      </div>

      <div className="results-heading">
        <div>
          <h3>Search Results</h3>
          <p>{filteredCompanies.length} companies found</p>
        </div>
      </div>

      {renderCompanyCards()}
    </>
  );

  // Company Records
  const renderRecords = () => (
    <>
      <div className="content-panel">
        <div className="panel-heading">
          <div>
            <h3>Company Records</h3>
            <p>Browse the company records in your dataset.</p>
          </div>
        </div>

        <div className="filter-row">
          <input
            className="record-search"
            type="text"
            placeholder="Search records..."
            value={searchQuery}
            onChange={(event) => handleSearchChange(event.target.value)}
          />

          <select
            value={selectedState}
            onChange={(event) => setSelectedState(event.target.value)}
          >
            {states.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value)}
          >
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="results-heading">
        <div>
          <h3>All Company Records</h3>
          <p>Showing {filteredCompanies.length} records</p>
        </div>
      </div>

      {renderCompanyCards()}
    </>
  );

  // Saved Companies
  const renderSavedCompanies = () => (
    <>
      <div className="content-panel">
        <div className="panel-heading">
          <div>
            <h3>Saved Companies</h3>
            <p>Your bookmarked company records.</p>
          </div>
        </div>

        <div className="saved-summary">
          <span>Total saved companies: </span>
          <strong>{savedCompanies.length}</strong>
        </div>
      </div>

      {savedCompanies.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">★</div>
          <h3>No saved companies yet</h3>
          <p>Visit Company Search and save companies to see them here.</p>
        </div>
      ) : (
        <div className="company-grid">
          {savedCompanies.map((company, index) => (
            <div
              className="company-card"
              key={company.company_number || `${company.name}-${index}`}
              onClick={() => openCompany(company)}
            >
              <div className="company-card-top">
                <div className="company-avatar">
                  {(company.name || "C").charAt(0).toUpperCase()}
                </div>

                <button
                  className="save-button"
                  onClick={(event) => {
                    event.stopPropagation();

                    setSavedCompanies((prev) =>
                      prev.filter(
                        (saved) =>
                          saved.company_number !== company.company_number
                      )
                    );
                  }}
                >
                  ★ Saved
                </button>
              </div>

              <h3>{company.name || "Unnamed Company"}</h3>

              <div className="company-details">
                <p>
                  <span>Company number</span>
                  <strong>{company.company_number || "—"}</strong>
                </p>

                <p>
                  <span>State</span>
                  <strong>{company.state || "—"}</strong>
                </p>
              </div>

              <div className="view-company">
                View company details <span>→</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );

  // Export
  const renderExport = () => (
    <div className="content-panel export-panel">
      <div className="export-icon">⇩</div>
      <h2>Export Company Data</h2>
      <p>
        Download your company records as a CSV file that can be
        opened in Microsoft Excel or other spreadsheet applications.
      </p>

      <div className="export-info">
        <div>
          <span>Records to export</span>
          <strong>{filteredCompanies.length}</strong>
        </div>
        <div>
          <span>File format</span>
          <strong>CSV</strong>
        </div>
      </div>

      <button className="primary-button" onClick={handleExport}>
        ⇩ Download CSV
      </button>

      <p className="export-note">
        Your current search and filters determine which records are exported.
      </p>
    </div>
  );

  // Settings
  const renderSettings = () => (
    <div className="content-panel settings-panel">
      <h3>Dataset Information</h3>
      <p>Information about the data currently loaded into CorpFind.</p>

      <div className="settings-row">
        <span>Dataset file</span>
        <strong>companies.csv</strong>
      </div>

      <div className="settings-row">
        <span>Total records loaded</span>
        <strong>{companies.length}</strong>
      </div>

      <div className="settings-row">
        <span>Search engine</span>
        <strong>Fuse.js</strong>
      </div>

      <div className="settings-row">
        <span>CSV processing</span>
        <strong>PapaParse</strong>
      </div>

      <div className="settings-row">
        <span>Application</span>
        <strong>CorpFind</strong>
      </div>
    </div>
  );

  // Company Profile
  const renderProfile = () => (
    <div className="content-panel profile-panel">
      <button className="back-button" onClick={goBack}>
        ← Back to {previousSection}
      </button>

      <div className="profile-heading">
        <div className="company-avatar large">
          {(selectedCompany.name || "C").charAt(0).toUpperCase()}
        </div>

        <div>
          <h2>{selectedCompany.name || "Company details"}</h2>
          <span className="status-badge">
            {selectedCompany.status || "Not specified"}
          </span>
        </div>
      </div>

      <h3 className="profile-section-title">Company Information</h3>

      <div className="profile-details-grid">
        <div>
          <span>Company Name</span>
          <strong>{selectedCompany.name || "—"}</strong>
        </div>

        <div>
          <span>Former Name</span>
          <strong>{selectedCompany.old_name || "—"}</strong>
        </div>

        <div>
          <span>Company Number</span>
          <strong>{selectedCompany.company_number || "—"}</strong>
        </div>

        <div>
          <span>State</span>
          <strong>{selectedCompany.state || "—"}</strong>
        </div>

        <div>
          <span>Company Status</span>
          <strong>{selectedCompany.status || "—"}</strong>
        </div>
      </div>
    </div>
  );

  // Active section routing
  const renderActiveSection = () => {
    if (selectedCompany) {
      return renderProfile();
    }

    switch (activeSection) {
      case "Overview":
        return renderOverview();
      case "Analytics":
        return renderAnalytics();
      case "Company Search":
        return renderSearch();
      case "Company Records":
        return renderRecords();
      case "Saved Companies":
        return renderSavedCompanies();
      case "Export Data":
        return renderExport();
      case "Settings":
        return renderSettings();
      default:
        return renderOverview();
    }
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loader" />
        <h2>Loading CorpFind...</h2>
        <p>Preparing your company database</p>
      </div>
    );
  }

  if (error) {
    return <div className="error-screen">{error}</div>;
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">C</div>
          <div>
            <h2>CorpFind</h2>
            <span>Company Discovery Platform</span>
          </div>
        </div>

        <div className="menu-label">MAIN MENU</div>

        <nav className="sidebar-menu">
          {menuItems.map((item) => (
            <button
              key={item.name}
              className={
                activeSection === item.name && !selectedCompany
                  ? "menu-item active"
                  : "menu-item"
              }
              onClick={() => {
                setSelectedCompany(null);
                setActiveSection(item.name);
              }}
            >
              <span className="menu-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-bottom-logo">C</div>
          <div>
            <strong>CorpFind</strong>
            <span>Company Intelligence Platform</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>
              {selectedCompany ? "Company Profile" : activeSection}
            </strong>
          </div>

          <div className="topbar-right">
            <span className="database-indicator" />
            <span>Database Connected</span>
          </div>
        </header>

        <section className="page-content">
          <div className="page-title">
            <div>
              <h1>
                {selectedCompany
                  ? "Company Profile"
                  : activeSection}
              </h1>

              <p>
                {selectedCompany
                  ? "View company information and details."
                  : "Manage and explore your company database."}
              </p>
            </div>
          </div>

          {renderActiveSection()}
        </section>
      </main>
    </div>
  );
}

export default App;