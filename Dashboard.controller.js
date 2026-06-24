sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageToast, JSONModel, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("com.tejh.salesorder.salesorder.controller.Dashboard", {
        
        onInit: function () {
            // Added explicit "Num" properties for the chart binding
            var oKpiModel = new JSONModel({
                TotalOrders: "...",
                PendingApprovals: "...",
                PendingApprovalsNum: 0,
                CompletedOrders: "...",
                CompletedOrdersNum: 0,
                RejectedOrders: "...",
                RejectedOrdersNum: 0
            });
            this.getView().setModel(oKpiModel, "kpiModel");

            var oRouter = this.getRouter();
            oRouter.getRoute("RouteDashboard").attachPatternMatched(this._onPatternMatched, this);
        },

        _onPatternMatched: function () {
            this._fetchKpiData();
        },

        _fetchKpiData: function () {
            var oModel = this.getOwnerComponent().getModel(); 
            var oKpiModel = this.getView().getModel("kpiModel");

            if (!oModel) return;

            // --- A. Count Total Orders ---
            oModel.read("/A_SalesOrder/$count", {
                success: function (sCount) {
                    oKpiModel.setProperty("/TotalOrders", sCount);
                },
                error: function () { oKpiModel.setProperty("/TotalOrders", "0"); }
            });

            // --- B. Count Pending Approvals ---
            var aPendingFilters = [new Filter("OverallSDProcessStatus", FilterOperator.EQ, 'A')];
            oModel.read("/A_SalesOrder/$count", {
                filters: aPendingFilters,
                success: function (sCount) { 
                    oKpiModel.setProperty("/PendingApprovals", sCount); 
                    oKpiModel.setProperty("/PendingApprovalsNum", parseFloat(sCount)); 
                },
                error: function () { oKpiModel.setProperty("/PendingApprovals", "0"); }
            });

            // --- C. Count Completed Orders ---
            var aCompletedFilters = [new Filter("OverallSDProcessStatus", FilterOperator.EQ, 'C')];
            oModel.read("/A_SalesOrder/$count", {
                filters: aCompletedFilters,
                success: function (sCount) { 
                    oKpiModel.setProperty("/CompletedOrders", sCount);
                    oKpiModel.setProperty("/CompletedOrdersNum", parseFloat(sCount)); 
                },
                error: function () { oKpiModel.setProperty("/CompletedOrders", "0"); }
            });

            // --- D. Count Rejected Orders ---
            var aRejectedFilters = [new Filter("OverallSDDocumentRejectionSts", FilterOperator.EQ, 'C')];
            oModel.read("/A_SalesOrder/$count", {
                filters: aRejectedFilters,
                success: function (sCount) { 
                    oKpiModel.setProperty("/RejectedOrders", sCount); 
                    oKpiModel.setProperty("/RejectedOrdersNum", parseFloat(sCount));
                },
                error: function () { oKpiModel.setProperty("/RejectedOrders", "0"); }
            });
        },

        // --- Chart Interaction Handler ---
        onChartSelection: function (oEvent) {
            var oSegment = oEvent.getParameter("segment");
            if (oSegment) {
                var sLabel = oSegment.getLabel();
                MessageToast.show("Drill-down to " + sLabel + " orders");
                // Future Implementation: Route to View1 and pass sLabel as a filter parameter
            }
        },

        // --- Navigation Helpers ---
        getRouter: function () {
            return sap.ui.core.UIComponent.getRouterFor(this);
        },

        onNavToCreate: function () {
            this.getRouter().navTo("RouteCreate");
        },

        onNavToView1: function () {
            this.getRouter().navTo("RouteView1");
        },

        onNavToAnalytics: function () {
            MessageToast.show("Reports functionality coming soon!");
        }
    });
});