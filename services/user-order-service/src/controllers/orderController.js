
const { pool } = require("../config/db");

const publishOrderEvent = require("../rabbitmq/publisher");

// Safely publish events without failing the database request
const safePublish = (event) => {
    try {
        publishOrderEvent(event);
    } catch (error) {
        console.error("RabbitMQ publishing error:", error.message);
    }
};


// CREATE ORDER
const createOrder = async (req, res) => {
    try {
        const {
            restaurantId,
            items,
            totalAmount,
            deliveryAddress
        } = req.body;

        if (
            !restaurantId ||
            !Array.isArray(items) ||
            items.length === 0 ||
            !Number.isFinite(Number(totalAmount)) ||
            Number(totalAmount) <= 0 ||
            typeof deliveryAddress !== "string" ||
            !deliveryAddress.trim()
        ) {
            return res.status(400).json({
                message: "Valid restaurantId, items, totalAmount and deliveryAddress are required"
            });
        }

        const result = await pool.query(
            `INSERT INTO orders (
                user_id,
                restaurant_id,
                items,
                total_amount,
                delivery_address
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *`,
            [
                req.user.id,
                restaurantId,
                JSON.stringify(items),
                totalAmount,
                deliveryAddress.trim()
            ]
        );

        const order = result.rows[0];

        safePublish({
            type: "order.created",
            orderId: order.id,
            userId: order.user_id,
            restaurantId: order.restaurant_id,
            items: order.items,
            totalAmount: order.total_amount,
            deliveryAddress: order.delivery_address
        });

        return res.status(201).json({
            message: "Order created successfully",
            order
        });

    } catch (error) {
        console.error("Create order error:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
};


// GET MY ORDERS
const getOrders = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                restaurant_id,
                items,
                total_amount,
                delivery_address,
                status,
                created_at
            FROM orders
            WHERE user_id = $1
            ORDER BY created_at DESC`,
            [req.user.id]
        );

        return res.status(200).json({
            orders: result.rows
        });

    } catch (error) {
        console.error("Get orders error:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
};


// GET ONE ORDER
const getOrderById = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                restaurant_id,
                items,
                total_amount,
                delivery_address,
                status,
                created_at
            FROM orders
            WHERE id = $1 AND user_id = $2`,
            [
                req.params.id,
                req.user.id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        return res.status(200).json({
            order: result.rows[0]
        });

    } catch (error) {
        console.error("Get order error:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
};


// CANCEL ORDER
const cancelOrder = async (req, res) => {
    try {
        const result = await pool.query(
            `UPDATE orders
             SET status = 'CANCELLED'
             WHERE id = $1
               AND user_id = $2
               AND status = 'PLACED'
             RETURNING *`,
            [
                req.params.id,
                req.user.id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({
                message: "Order not found or cannot be cancelled"
            });
        }

        const updatedOrder = result.rows[0];

        safePublish({
            type: "order.cancelled",
            orderId: updatedOrder.id,
            userId: updatedOrder.user_id,
            restaurantId: updatedOrder.restaurant_id
        });

        return res.status(200).json({
            message: "Order cancelled successfully",
            order: updatedOrder
        });

    } catch (error) {
        console.error("Cancel order error:", error);

        return res.status(500).json({
            message: "Server error"
        });
    }
};


module.exports = {
    createOrder,
    getOrders,
    getOrderById,
    cancelOrder
};
