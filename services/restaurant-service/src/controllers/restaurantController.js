
const { pool } = require("../config/db");

// CREATE RESTAURANT
const createRestaurant = async (req, res) => {
  try {
    const {
      name,
      description,
      email,
      phone,
      address,
      city,
      state,
      pincode,
      cuisine,
      image,
      is_open,
      opening_time,
      closing_time
    } = req.body || {};

    // Required fields
    if (!name || !email || !phone || !address || !city || !state || !pincode) {
      return res.status(400).json({
        message: "Name, email, phone, address, city, state and pincode are required"
      });
    }

    if (cuisine !== undefined && !Array.isArray(cuisine)) {
      return res.status(400).json({
        message: "Cuisine must be an array"
      });
    }

    const result = await pool.query(
      `INSERT INTO restaurants
      (
        name,
        description,
        email,
        phone,
        address,
        city,
        state,
        pincode,
        cuisine,
        image,
        is_open,
        opening_time,
        closing_time
      )
      VALUES
      ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        name,
        description || null,
        email,
        phone,
        address,
        city,
        state,
        pincode,
        cuisine || [],
        image || null,
        is_open ?? true,
        opening_time || null,
        closing_time || null
      ]
    );

    res.status(201).json({
      message: "Restaurant created successfully",
      restaurant: result.rows[0]
    });

  } catch (error) {
    console.error("RESTAURANT API ERROR:", error.message, error.code || "");

    if (error.code === "23505") {
      return res.status(409).json({
        message: "A restaurant with this email already exists"
      });
    }

    if (["22007", "22P02", "23502", "23514"].includes(error.code)) {
      return res.status(400).json({
        message: "Invalid restaurant data",
        error: error.message
      });
    }

    return res.status(500).json({
      message: "Restaurant API failed",
      error: error.message,
      code: error.code || null
    });
  }
};


// GET ALL RESTAURANTS
const getRestaurants = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM restaurants ORDER BY created_at DESC`
    );

    res.status(200).json({
      count: result.rows.length,
      restaurants: result.rows
    });

  } catch (error) {
    console.error("Get restaurants error:", error.message);

    res.status(500).json({
      message: "Failed to fetch restaurants",
      error: error.message
    });
  }
};


// GET RESTAURANT BY ID
const getRestaurantById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id) || Number(id) < 1) {
      return res.status(400).json({
        message: "Invalid restaurant ID"
      });
    }

    const result = await pool.query(
      `SELECT * FROM restaurants WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Restaurant not found"
      });
    }

    res.status(200).json({
      restaurant: result.rows[0]
    });

  } catch (error) {
    console.error("Get restaurant by ID error:", error.message);

    res.status(500).json({
      message: "Failed to fetch restaurant",
      error: error.message
    });
  }
};


module.exports = {
  createRestaurant,
  getRestaurants,
  getRestaurantById
};
