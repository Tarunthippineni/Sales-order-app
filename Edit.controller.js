sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageBox, MessageToast, JSONModel, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("com.tejh.salesorder.salesorder.controller.Edit", {

        onInit: function () {
            this._deletedItems = [];
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteEdit").attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            this._clearFields();
            this._deletedItems = [];
            
            // Extract the encoded OData path from the router (e.g., /A_SalesOrder('1000001'))
            var sOrderPath = decodeURIComponent(oEvent.getParameter("arguments").OrderPath);
            
            // Extract just the Sales Order number using Regex for the Item filtering later
            var aMatch = sOrderPath.match(/'([^']+)'/);
            var sSalesOrder = aMatch ? aMatch[1] : null;

            if (sSalesOrder) {
                this._fetchOrderAndItems(sOrderPath, sSalesOrder);
            }
        },

        _fetchOrderAndItems: function (sOrderPath, sSalesOrder) {
            this.getView().setBusy(true);
            var oModel = this.getOwnerComponent().getModel();

            // 1. Fetch Header Manually
            oModel.read(sOrderPath, {
                success: function (oData) {
                    this.byId("inpSalesOrder").setValue(oData.SalesOrder || "");
                    this.byId("inpCustomer").setValue(oData.SoldToParty || "");
                    this.byId("inpOrderType").setValue(oData.SalesOrderType || "");
                    this.byId("inpPONumber").setValue(oData.PurchaseOrderByCustomer || "");
                    this.byId("inpShipCond").setValue(oData.ShippingCondition || "");
                    this.byId("inpPlace").setValue(oData.IncotermsLocation1 || "");

                    if (oData.RequestedDeliveryDate) {
                        var oDate = new Date(oData.RequestedDeliveryDate);
                        var sDate = oDate.toISOString().split("T")[0];
                        this.byId("dpReqDelDate").setValue(sDate);
                    }
                }.bind(this),
                error: function () {
                    MessageBox.error("Sales Order Header Not Found");
                    this.getView().setBusy(false);
                }.bind(this)
            });

            // 2. Fetch Items Manually
            oModel.read("/A_SalesOrderItem", {
                filters: [new Filter("SalesOrder", FilterOperator.EQ, sSalesOrder)],
                success: function (oData) {
                    this.getView().setBusy(false);
                    var aItems = oData.results || [];

                    // Map fetched items into our local JSON model structure
                    var aMappedItems = aItems.map(function(item) {
                        return {
                            SalesOrder: item.SalesOrder,
                            SalesOrderItem: item.SalesOrderItem,
                            Material: item.Material,
                            SalesOrderItemText: item.SalesOrderItemText,
                            RequestedQuantity: item.RequestedQuantity,
                            RequestedQuantityUnit: item.RequestedQuantityUnit,
                            isNew: false
                        };
                    });

                    var oItemsModel = new JSONModel(aMappedItems);
                    this.getView().setModel(oItemsModel, "items");
                }.bind(this),
                error: function () {
                    this.getView().setBusy(false);
                    MessageBox.error("Failed to Fetch Items");
                }.bind(this)
            });
        },

        onAddItem: function () {
            var oItemsModel = this.getView().getModel("items");
            if (!oItemsModel) {
                oItemsModel = new JSONModel([]);
                this.getView().setModel(oItemsModel, "items");
            }

            var aItems = oItemsModel.getData();
            var iNextItemNo = 10; // Default SAP starting interval

            // Auto-increment logic based on your reference code
            if (aItems.length > 0) {
                var iLast = parseInt(aItems[aItems.length - 1].SalesOrderItem, 10);
                if (!isNaN(iLast)) {
                    iNextItemNo = iLast + 10;
                }
            }

            var sSalesOrder = this.byId("inpSalesOrder").getValue().trim();

            aItems.push({
                SalesOrder: sSalesOrder,
                SalesOrderItem: iNextItemNo.toString(),
                Material: "",
                SalesOrderItemText: "",
                RequestedQuantity: "1",
                RequestedQuantityUnit: "EA",
                isNew: true
            });

            oItemsModel.setData(aItems);
            oItemsModel.refresh(true);
        },

        onDeleteSelectedItems: function () {
            var oTable = this.byId("editItemsTable");
            var aSelectedContexts = oTable.getSelectedContexts();
            var oItemsModel = this.getView().getModel("items");

            if (aSelectedContexts.length === 0) {
                MessageBox.warning("Please select items to delete");
                return;
            }

            var aItems = oItemsModel.getData();

            // Sort descending to safely splice array
            var aIndices = aSelectedContexts.map(function(c) { 
                return parseInt(c.getPath().substring(1), 10); 
            }).sort(function(a, b) { return b - a; });

            aIndices.forEach(function(iIndex) {
                var oItem = aItems[iIndex];
                if (!oItem.isNew) {
                    this._deletedItems.push(oItem); // Queue for backend deletion
                }
                aItems.splice(iIndex, 1); // Remove from UI
            }.bind(this));

            oItemsModel.setData(aItems);
            oItemsModel.refresh(true);
            oTable.removeSelections(true);
            MessageToast.show("Selected Items Removed from View");
        },

        // --- THE SEQUENTIAL SAVE CHAIN ---

        onSaveCompleteOrder: function () {
            var sSalesOrder = this.byId("inpSalesOrder").getValue().trim();
            if (!sSalesOrder) return;

            this.getView().setBusy(true);

            var sPONumber = this.byId("inpPONumber").getValue();
            var sDateStr = this.byId("dpReqDelDate").getValue();
            var sShipping = this.byId("inpShipCond").getValue();
            var sPlace = this.byId("inpPlace").getValue();
            var oModel = this.getOwnerComponent().getModel();

            var oHeaderPayload = {
                PurchaseOrderByCustomer: sPONumber,
                ShippingCondition: sShipping,
                IncotermsLocation1: sPlace
            };

            if (sDateStr) {
                oHeaderPayload.RequestedDeliveryDate = new Date(sDateStr);
            }

            // Step 1: Update Header
            oModel.update("/A_SalesOrder('" + sSalesOrder + "')", oHeaderPayload, {
                success: function () {
                    this._updateAllItems(); // Trigger Step 2
                }.bind(this),
                error: function () {
                    this.getView().setBusy(false);
                    MessageBox.error("Header Update Failed");
                }.bind(this)
            });
        },

        _updateAllItems: function () {
            var oItemsModel = this.getView().getModel("items");
            var aItems = oItemsModel ? oItemsModel.getData() : [];

            if (!aItems || !aItems.length) {
                this._deleteMarkedItems().then(function() {
                    this._finalizeSave();
                }.bind(this));
                return;
            }

            var oModel = this.getOwnerComponent().getModel();

            // Create array of promises for every individual item
            var aPromises = aItems.map(function (oItem) {
                return new Promise(function (resolve, reject) {
                    
                    if (oItem.isNew) {
                        // Create New Item
                        var oPayload = {
                            SalesOrderItem: oItem.SalesOrderItem,
                            Material: oItem.Material,
                            SalesOrderItemText: oItem.SalesOrderItemText,
                            RequestedQuantity: oItem.RequestedQuantity.toString(),
                            RequestedQuantityUnit: oItem.RequestedQuantityUnit
                        };
                        oModel.create("/A_SalesOrder('" + oItem.SalesOrder + "')/to_Item", oPayload, {
                            success: resolve,
                            error: reject
                        });
                    } else {
                        // Update Existing Item
                        var oUpdatePayload = {
                            Material: oItem.Material,
                            SalesOrderItemText: oItem.SalesOrderItemText,
                            RequestedQuantity: oItem.RequestedQuantity.toString(),
                            RequestedQuantityUnit: oItem.RequestedQuantityUnit
                        };
                        var sItemPath = "/A_SalesOrderItem(SalesOrder='" + oItem.SalesOrder + "',SalesOrderItem='" + oItem.SalesOrderItem + "')";
                        oModel.update(sItemPath, oUpdatePayload, {
                            success: resolve,
                            error: reject
                        });
                    }
                });
            });

            // Step 2: Wait for all Creates and Updates to finish
            Promise.all(aPromises)
                .then(function () {
                    return this._deleteMarkedItems(); // Trigger Step 3
                }.bind(this))
                .then(function () {
                    this._finalizeSave();
                }.bind(this))
                .catch(function () {
                    this.getView().setBusy(false);
                    MessageBox.error("One or more Item updates failed. Check backend data.");
                }.bind(this));
        },

        _deleteMarkedItems: function () {
            if (!this._deletedItems || !this._deletedItems.length) {
                return Promise.resolve();
            }

            var oModel = this.getOwnerComponent().getModel();

            // Step 3: Delete marked items sequentially
            var aPromises = this._deletedItems.map(function (oItem) {
                return new Promise(function (resolve, reject) {
                    var sItemPath = "/A_SalesOrderItem(SalesOrder='" + oItem.SalesOrder + "',SalesOrderItem='" + oItem.SalesOrderItem + "')";
                    oModel.remove(sItemPath, {
                        success: resolve,
                        error: reject
                    });
                });
            });

            return Promise.all(aPromises);
        },

        _finalizeSave: function() {
            this.getView().setBusy(false);
            this._clearFields();
            this._deletedItems = [];
            
            // Signal View1 to refresh its table automatically
            if (this.getView().getModel("app")) {
                this.getView().getModel("app").setProperty("/requiresRefresh", true);
            }
            
            MessageBox.success("Complete Order Updated Successfully", {
                onClose: function () {
                    this.getOwnerComponent().getRouter().navTo("RouteView1");
                }.bind(this)
            });
        },

        _clearFields: function () {
            this.byId("inpSalesOrder").setValue("");
            this.byId("inpCustomer").setValue("");
            this.byId("inpOrderType").setValue("");
            this.byId("inpPONumber").setValue("");
            this.byId("dpReqDelDate").setValue("");
            this.byId("inpShipCond").setValue("");
            this.byId("inpPlace").setValue("");

            var oItemsModel = this.getView().getModel("items");
            if (oItemsModel) {
                oItemsModel.setData([]);
            }
        },

        onNavBack: function () {
            this._clearFields();
            this.getOwnerComponent().getRouter().navTo("RouteView1");
        }
    });
});