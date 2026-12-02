const { pool } = require("../config/db");

// CREATE FOOD
const createFood = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    if (!/^\d+$/.test(restaurantId) || Number(restaurantId) < 1) {
      return res.status(400).json({
        message: "Invalid restaurant ID"
      });
    }

    const restaurantResult = await pool.query(
      `SELECT id FROM restaurants WHERE id = $1`,
      [restaurantId]
    );

    if (restaurantResult.rows.length === 0) {
      return res.status(404).json({
        message: "Restaurant not found"
      });
    }

    const {
      name,
      description,
      price,
      category,
      image,
      is_available
    } = req.body || {};

    if (!name || price === undefined || price === null || Number.isNaN(Number(price)) || Number(price) < 0) {
      return res.status(400).json({
        message: "Valid name and non-negative price are required"
      });
    }

    const result = await pool.query(
      `INSERT INTO menu_items
      (restaurant_id, name, description, price, category, image, is_available)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        restaurantId,
        name,
        description || null,
        Number(price),
        category || null,
        image || null,
        is_available ?? true
      ]
    );

    res.status(201).json({
      message: "Food created",
      food: result.rows[0]
    });
  } catch (error) {
    console.error("CREATE FOOD ERROR:", error.message, error.code || "");

    if (["22P02", "23502", "23503", "23514"].includes(error.code)) {
      return res.status(400).json({
        message: "Invalid food item data",
        error: error.message
      });
    }

    res.status(500).json({
      message: "Failed to create food item",
      error: error.message
    });
  }
};

// GET FOOD
const getFoods = async (req, res) => {
  try {
    const { restaurantId } = req.params;

    if (!/^\d+$/.test(restaurantId) || Number(restaurantId) < 1) {
      return res.status(400).json({
        message: "Invalid restaurant ID"
      });
    }

    const result = await pool.query(
      `SELECT * FROM menu_items WHERE restaurant_id = $1 ORDER BY created_at DESC`,
      [restaurantId]
    );

    res.status(200).json({
      count: result.rows.length,
      foods: result.rows
    });
  } catch (error) {
    console.error("GET FOODS ERROR:", error.message, error.code || "");

    res.status(500).json({
      message: "Failed to fetch food items",
      error: error.message
    });
  }
};

module.exports = {
  createFood,
  getFoods
};
